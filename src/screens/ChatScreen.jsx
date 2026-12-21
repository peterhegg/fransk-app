import { proxyFetch, apiErrorText, SERVICE_UNREACHABLE_MSG, PROXY_LIMITS } from "../api.js";
import { useState, useRef, useEffect } from "react";
import { SESSION_KEY } from "../constants.js";
import { nextWordId } from "../wordbank/ids.js";
import { BOOK_EXCERPTS, langNameNo } from "../content.js";
import { todayStr, logDailyAnswer, renderMessage, extractSuggestions, stripSuggestions, parseLearnLine, buildSystemPrompt, loadUserProfile, getActiveGoal, loadGoalOrder } from "../utils.jsx";
import { TutorAnimated } from "../components/Tutor/Tutor.jsx";
import { tutorVisible } from "../hooks/useTutorPrefs.js";

import BottomNav from "../components/BottomNav.jsx";
import SpeakableWord from "../components/frame/SpeakableWord.jsx";

const ICON_ONLY = { justifyContent: "center", gap: 0, flexShrink: 0 };

export default function ChatScreen({ mode, words, setWords, isOnline, speak, speaking, sessionMsgs, setSessionMsgs, onBack, onShowWords, screen, showWords, onNav, tutorPrefs }) {
  const [messages, setMessages] = useState(() => {
    const starter = mode?.id === "teksthjelp"
      ? `Lim inn en tekst på ${langNameNo}, eller spør om et ord.`
      : `Hva lurer du på om ${langNameNo}?`;
    return [{ role: "assistant", content: starter, mode: mode?.id }];
  });
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showBooks, setShowBooks] = useState(false);
  const [recentTexts, setRecentTexts] = useState(() => { try { return JSON.parse(localStorage.getItem("fransk-recent-texts") || "[]"); } catch { return []; } });
  const bottomRef = useRef(null);
  const lastMsgRef = useRef(null);
  const abortRef = useRef(null);
  const textareaRef = useRef(null);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      const diff = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKeyboardOffset(diff);
    };
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);

  useEffect(() => {
    // A new reply is read from its first line; otherwise follow the bottom.
    if (!loading && messages[messages.length - 1]?.role === "assistant") lastMsgRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    else bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);
  useEffect(() => { return () => { abortRef.current?.abort(); }; }, []);

  const processedMsgCount = useRef(0);
  useEffect(() => {
    const newMsgs = messages.slice(processedMsgCount.current);
    newMsgs.forEach(msg => {
      if (msg.role === "assistant") {
        [...(msg.content.matchAll(/✓ LÆRT: .+/g) || [])].forEach(m => {
          const parsed = parseLearnLine(m[0]);
          setWords(prev => {
            if (prev.some(w => w.fr === parsed.fr)) return prev;
            const currentGoalId = getActiveGoal(prev, loadGoalOrder()).id;
            return [...prev, { id: nextWordId(), ...parsed, level: 0, nextReview: Date.now() + 86400000, added: Date.now(), goal: currentGoalId }];
          });
        });
      }
    });
    processedMsgCount.current = messages.length;
  }, [messages, setWords]);

  const send = async (override) => {
    const text = (override || input).trim();
    if (!text || loading) return;
    setInput("");
    const next = [...messages, { role: "user", content: text }];
    setMessages(next); setLoading(true);
    setSessionMsgs(s => {
      const n = s + 1;
      try { localStorage.setItem(SESSION_KEY, JSON.stringify({ date: todayStr(), count: n })); } catch {}
      return n;
    });
    let wordSample = words.length > 0
      ? [...words].sort((a, b) => (a.points || 0) - (b.points || 0)).slice(0, 80)
      : [];
    const san = s => String(s || "").replace(/\n/g, " ").slice(0, 60);
    const buildWordCtx = () => wordSample.length > 0
      ? `\n\nElevens ordbank (${words.length} ord totalt, viser ${wordSample.length} minst mestrede):\n` +
        wordSample.map(w => `- ${san(w.fr)}${w.no ? ` = ${san(w.no)}` : ""}${w.phonetic ? ` (${san(w.phonetic)})` : ""} [niv. ${w.level}]`).join("\n") +
        `\n\nDisse ordene KAN eleven. Ikke re-introduser dem som nye. Bygg heller samtaler der disse ordene inngår naturlig.`
      : "";
    // The Worker cuts a system prompt at PROXY_LIMITS.system, which would drop the mode line
    // at the end: fewer words go along instead.
    const baseSystem = buildSystemPrompt(loadUserProfile());
    const modeLine = `\nModus: ${mode?.label?.toUpperCase()}`;
    let wordCtx = buildWordCtx();
    while (wordSample.length > 0 && (baseSystem + wordCtx + modeLine).length > PROXY_LIMITS.system) {
      wordSample = wordSample.slice(0, Math.max(0, wordSample.length - 5));
      wordCtx = buildWordCtx();
    }
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await proxyFetch({
          model: "claude-sonnet-5-6",
          max_tokens: 2000,
          system: baseSystem + wordCtx + modeLine,
          messages: next.map(m => ({ role: m.role, content: m.content })),
        }, { signal: controller.signal });
      const data = await res.json().catch(() => ({}));
      const okText = data.content?.find(b => b.type === "text")?.text;
      const reply = okText || apiErrorText(data, res.status);
      if (mode?.id === "teksthjelp" && text) {
        setRecentTexts(prev => {
          const n2 = [text, ...prev.filter(t => t !== text)].slice(0, 5);
          try { localStorage.setItem("fransk-recent-texts", JSON.stringify(n2)); } catch {}
          return n2;
        });
      }
      // A turn counts only when the tutor answered; the kind follows the chat mode.
      if (okText) logDailyAnswer(mode?.id?.includes("grammatikk") ? "grammar" : mode?.id?.includes("glose") ? "vocab" : "voice");
      setMessages([...next, { role: "assistant", content: reply, mode: mode?.id, ...(okText ? {} : { isError: true }) }]);
    } catch (err) {
      // A timeout aborts inside proxyFetch and must still be reported.
      if (!controller.signal.aborted) {
        setMessages([...next, { role: "assistant", content: SERVICE_UNREACHABLE_MSG, isError: true }]);
      }
    }
    setLoading(false);
  };

  const suggestions = (() => {
    const last = [...messages].reverse().find(m => m.role === "assistant");
    return last && !loading ? extractSuggestions(last.content) : [];
  })();

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)", paddingBottom: 84 + keyboardOffset }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", borderBottom: "1px solid var(--border)", background: "var(--surface)", boxShadow: "var(--shadow-sm)" }}>
        <button onClick={onBack} style={{ background: "none", border: "none", color: "var(--cream-deep)", fontSize: "var(--ex-small-size)", cursor: "pointer", fontFamily: "var(--font-body)", minHeight: 44, padding: "0 8px" }}>← Tilbake</button>
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16 }}>
          <span style={{ color: "var(--cream)" }}>{mode?.icon}</span><span>{mode?.label}</span>
        </div>
        <button onClick={onShowWords} style={{ background: "none", border: "1px solid var(--border)", borderRadius: 20, color: "var(--cream-deep)", fontSize: "var(--ex-small-size)", padding: "4px 12px", minHeight: 44, minWidth: 44, cursor: "pointer", fontFamily: "var(--font-body)" }}>◈ {words.length}</button>
      </div>

      {!isOnline && (
        <div style={{ background: "var(--accent-bg)", borderBottom: "1px solid var(--border)", padding: "8px 16px", fontSize: "var(--ex-small-size)", color: "var(--text)", textAlign: "center" }}>
          Ingen internettforbindelse — Claude er ikke tilgjengelig
        </div>
      )}

      {mode?.id === "teksthjelp" && (
        <button onClick={() => setShowBooks(b => !b)}
          style={{ background: "var(--accent-bg)", border: "none", borderBottom: "1px solid var(--border)", color: "var(--text)", fontFamily: "var(--font-body)", fontSize: "var(--ex-small-size)", minHeight: 44, padding: "10px 16px", cursor: "pointer", textAlign: "left", width: "100%" }}>
          {showBooks ? "▲ Lukk boksamling" : "▼ Velg setning fra bøkene dine"}
        </button>
      )}
      {showBooks && (
        <div style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)", padding: "12px 16px", display: "flex", flexDirection: "column", gap: 8, maxHeight: 260, overflowY: "auto" }}>
          {recentTexts.length > 0 && (
            <>
              <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>Nylig brukt</div>
              {recentTexts.map((t, i) => (
                <div key={`r${i}`} style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                  <button onClick={() => { setInput(t); setShowBooks(false); }}
                    style={{ flex: 1, minWidth: 0, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 12px", minHeight: 44, cursor: "pointer", textAlign: "left", fontFamily: "var(--font-body)" }}>
                    <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text)", lineHeight: 1.45, overflowWrap: "anywhere" }}>"{t}"</div>
                  </button>
                  <SpeakableWord text={t} speak={speak} iconSize={20} style={ICON_ONLY}>{""}</SpeakableWord>
                </div>
              ))}
              <div style={{ height: 1, background: "var(--border)", margin: "4px 0" }} />
            </>
          )}
          {BOOK_EXCERPTS.map((ex, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
              <button onClick={() => { setInput(ex.text); setShowBooks(false); }}
                style={{ flex: 1, minWidth: 0, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, padding: "10px 14px", minHeight: 44, cursor: "pointer", textAlign: "left", fontFamily: "var(--font-body)" }}>
                <div style={{ fontSize: "var(--ex-small-size)", color: "var(--cream-deep)", lineHeight: 1.4, marginBottom: 4 }}>{ex.book} · {ex.hint}</div>
                <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", lineHeight: 1.5 }}>"{ex.text}"</div>
              </button>
              <SpeakableWord text={ex.text} speak={speak} iconSize={20} style={ICON_ONLY}>{""}</SpeakableWord>
            </div>
          ))}
        </div>
      )}

      <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
        {messages.map((msg, i) => (
          <div key={i} ref={i === messages.length - 1 ? lastMsgRef : undefined} style={{ ...(i === 0 ? { marginTop: "auto" } : null), ...(msg.role === "user"
            ? { alignSelf: "flex-end", maxWidth: "80%", background: "var(--accent-bg)", border: "1px solid var(--border)", borderRadius: "18px 4px 18px 18px", padding: "12px 16px", fontSize: "var(--ex-body-size)", lineHeight: 1.6 }
            : msg.content.includes("✓ LÆRT:")
              ? { alignSelf: "flex-start", maxWidth: "88%", background: "var(--fb-correct-bg)", border: "1px solid var(--fb-correct-border)", borderRadius: "4px 18px 18px 18px", padding: "12px 16px", boxShadow: "var(--shadow-sm)" }
              : { alignSelf: "flex-start", maxWidth: "88%", background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "4px 18px 18px 18px", padding: "12px 16px", boxShadow: "var(--shadow-sm)" }) }}>
            {msg.role === "assistant" && !msg.isError && (
              <div style={{ fontSize: "var(--ex-small-size)", color: "var(--cream-deep)", marginBottom: 6, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>Claude ✦</span>
                <div style={{ display: "flex", gap: 8, margin: "-8px -10px 0 8px" }}>
                  <button aria-label="Hør" onClick={() => speak(stripSuggestions(msg.content))} style={{ background: "none", border: "none", color: speaking ? "var(--cream)" : "var(--text-subtle)", fontSize: 18, cursor: "pointer", padding: 0, minWidth: 44, minHeight: 44 }}>🔊</button>
                  <button aria-label="Hør sakte" onClick={() => speak(stripSuggestions(msg.content), 0.4)} style={{ background: "none", border: "none", color: speaking ? "var(--cream)" : "var(--text-subtle)", fontSize: 18, cursor: "pointer", padding: 0, minWidth: 44, minHeight: 44 }}>🐢</button>
                </div>
              </div>
            )}
            <div className="chat-text" style={{ fontSize: "var(--ex-body-size)", lineHeight: 1.75, color: "var(--text)" }}>{renderMessage(msg.role === "assistant" ? stripSuggestions(msg.content) : msg.content)}</div>
            {msg.role === "user" && (
              <div style={{ display: "flex", justifyContent: "flex-end", margin: "0 -8px -8px 0" }}>
                <SpeakableWord text={msg.content} speak={speak} iconSize={20} style={ICON_ONLY}>{""}</SpeakableWord>
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div style={{
            background: "var(--surface)", border: "1px solid var(--border)",
            borderRadius: 22, padding: "24px 22px",
            display: "flex", flexDirection: "column", alignItems: "center",
            textAlign: "center", gap: 14, margin: "8px 16px",
          }}>
            {tutorPrefs && tutorVisible(tutorPrefs) ? (
              <>
                <div style={{ color: "var(--accent, #5a9af0)" }}>
                  <TutorAnimated persona={tutorPrefs.tutorPersona} emotion="thinking" accessory="pen" crop="bust" size={120} title={`${tutorPrefs.tutorName} tenker`} />
                </div>
                <div style={{ fontFamily: "var(--font-display)", fontSize: 17, color: "var(--text)", lineHeight: 1.4 }}>
                  {tutorPrefs.tutorName} tenker.
                </div>
                <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", lineHeight: 1.4 }}>
                  slår opp i sine egne notater
                </div>
              </>
            ) : (
              <div style={{ fontFamily: "var(--font-display)", fontSize: 16, color: "var(--text-subtle)", padding: "8px 0" }}>
                Tenker…
              </div>
            )}
            <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
              {[0, 1, 2].map(i => (
                <span key={i} style={{ width: 5, height: 5, borderRadius: 99, background: "var(--accent, #5a9af0)", opacity: 0.3 + i * 0.2 }} />
              ))}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {suggestions.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, padding: "8px 16px 0", background: "var(--surface)", borderTop: "1px solid var(--border)" }}>
          {suggestions.map((s, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 2, maxWidth: "100%" }}>
              <button onClick={() => send(s)} className="suggestion-chip"
                style={{ minWidth: 44, minHeight: 44, background: "none", border: "1px solid var(--border)", borderRadius: 22, color: "var(--cream-deep)", fontFamily: "var(--font-body)", fontSize: "var(--ex-small-size)", lineHeight: 1.4, padding: "6px 14px", cursor: "pointer" }}>
                {s}
              </button>
              <SpeakableWord text={s} speak={speak} iconSize={20} style={ICON_ONLY}>{""}</SpeakableWord>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 10, padding: "12px 16px", borderTop: "1px solid var(--border)", background: "var(--surface)", alignItems: "flex-end" }}>
        <textarea
          ref={textareaRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          onFocus={() => setTimeout(() => textareaRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 300)}
          placeholder="Skriv her..." className="input-glow"
          style={{ flex: 1, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)", fontFamily: "var(--font-body)", fontSize: "var(--ex-body-size)", padding: "10px 14px", resize: "none", outline: "none", lineHeight: 1.5 }}
          rows={2} />
        <button onClick={() => send()} disabled={loading || !input.trim()}
          style={{ background: loading || !input.trim() ? "var(--accent-bg)" : "var(--cream)", border: "none", borderRadius: 14, color: loading || !input.trim() ? "var(--text-subtle)" : "var(--bg)", fontFamily: "var(--font-body)", fontWeight: "500", fontSize: "var(--ex-small-size)", padding: "10px 18px", minHeight: 44, minWidth: 44, cursor: loading || !input.trim() ? "default" : "pointer", whiteSpace: "nowrap" }}>
          Send
        </button>
      </div>
      <BottomNav screen={screen} showWords={showWords} onNav={onNav} />
    </div>
  );
}
