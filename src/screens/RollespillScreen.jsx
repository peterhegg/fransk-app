import { proxyFetch, apiErrorText, SERVICE_UNREACHABLE_MSG } from "../api.js";
import { tutorName } from "../hooks/useTutorPrefs.js";
import { useState, useRef, useEffect } from "react";
import { loadUserProfile, logGameSession, logDailyAnswer } from "../utils.jsx";
import BottomNav from "../components/BottomNav.jsx";
import { GameHeader, GameProgress, CountPill, GameResult, LoadingState, PrimaryButton, GhostButton, NAV_H } from "../components/GameUI.jsx";
import { SpeakableWord, useExitConfirm, EXIT_TEXT, GAME_EXIT_TEXT } from "../components/frame/index.js";
import { getActiveLang } from "../languages/index.js";
import "../styles/snakk-rollespill.css";

const SCENARIOS_BY_LANG = {
  fr: [
    { id: "restaurant", label: "På restaurant",    icon: "🍽️", desc: "Bestill mat og drikke",          role: "a friendly French waiter at a cozy Parisian bistro" },
    { id: "kafe",       label: "På kafeen",         icon: "☕", desc: "Bestill kaffe og et lite måltid", role: "a French café waiter in a Parisian café" },
    { id: "butikk",     label: "I butikken",        icon: "🛍️", desc: "Kjøp klær eller suvenirer",      role: "a helpful French boutique shopkeeper" },
    { id: "tog",        label: "På togstasjonen",   icon: "🚂", desc: "Kjøp billett, finn rett tog",     role: "a French train station clerk at Gare du Nord" },
    { id: "hotell",     label: "På hotellet",       icon: "🏨", desc: "Sjekk inn og få hjelp",           role: "a friendly French hotel receptionist" },
    { id: "marked",     label: "På markedet",       icon: "🥖", desc: "Kjøp brød, ost og frukt",         role: "a French market vendor selling bread, cheese and produce" },
  ],
  "de-CH": [
    { id: "restaurant", label: "På restaurant",    icon: "🍽️", desc: "Bestill mat og drikke",          role: "a friendly Swiss waiter speaking Standard German at a cozy Zurich Beizli" },
    { id: "kafe",       label: "På kafeen",         icon: "☕", desc: "Bestill kaffe og et lite måltid", role: "a Swiss café server speaking Standard German in a Zurich Kaffeehaus" },
    { id: "butikk",     label: "I butikken",        icon: "🛍️", desc: "Kjøp klær eller suvenirer",      role: "a helpful Swiss shopkeeper speaking Standard German" },
    { id: "tog",        label: "På togstasjonen",   icon: "🚂", desc: "Kjøp billett, finn rett tog",     role: "a Swiss train station clerk speaking Standard German at Zürich HB" },
    { id: "hotell",     label: "På hotellet",       icon: "🏨", desc: "Sjekk inn og få hjelp",           role: "a friendly Swiss hotel receptionist speaking Standard German" },
    { id: "marked",     label: "På markedet",       icon: "🥖", desc: "Kjøp brød, ost og frukt",         role: "a Swiss market vendor speaking Standard German, selling Zopf, Gruyère and seasonal produce" },
  ],
};
function getScenarios(langId) { return SCENARIOS_BY_LANG[langId] || SCENARIOS_BY_LANG.fr; }

const FALLBACK_OPTIONS_BY_LANG = {
  fr:      [{ fr: "Je comprends.", no: "Jeg forstår." }, { fr: "D'accord, merci.", no: "Greit, takk." }, { fr: "Pouvez-vous répéter?", no: "Kan du gjenta?" }],
  "de-CH": [{ fr: "Ich verstehe.", no: "Jeg forstår." }, { fr: "Gut, danke.", no: "Greit, takk." },      { fr: "Können Sie das wiederholen?", no: "Kan du gjenta?" }],
};
function getFallback(langId) { return FALLBACK_OPTIONS_BY_LANG[langId] || FALLBACK_OPTIONS_BY_LANG.fr; }

const MAX_TURNS = 6;
// An unfinished conversation is not saved.
const EXIT_ROUND = { title: EXIT_TEXT.title, body: GAME_EXIT_TEXT.body };

function systemPrompt(scenario, profile, words, lang) {
  const vocabList = words && words.length > 0
    ? words.map(w => w.fr).join(", ")
    : null;

  return `You are a ${lang.promptName} conversation partner playing the role of ${scenario.role}. You help a Norwegian ${profile.level || "A1/A2"} learner${profile.dysleksi ? " with dyslexia" : ""} practice real ${lang.nameEn}.

RULES:
- Your ${lang.nameEn} replies must be short and simple (A1/A2, max 1-2 sentences).
- Always include a Norwegian translation of your reply.
- Always give exactly 3 response options the learner can say. Options must be realistic for the scenario, at A1/A2 level, and meaningfully different from each other. Use vocabulary from the student's word list where possible.
- Only set done:true after the conversation has had ${MAX_TURNS} full exchanges. Never before.

ALWAYS respond with valid JSON only — no markdown, no explanation:
{"reply_fr":"[${lang.nameEn} greeting]","reply_no":"[Norwegian translation]","options":[{"fr":"[option 1 in ${lang.nameEn}]","no":"[Norwegian]"},{"fr":"[option 2 in ${lang.nameEn}]","no":"[Norwegian]"},{"fr":"[option 3 in ${lang.nameEn}]","no":"[Norwegian]"}],"done":false}

When done (after ${MAX_TURNS} exchanges):
{"done":true,"score":4,"comment":"Norwegian feedback in 2-3 sentences. Mention what went well and one thing to improve.","corrections":["Specific mistake if any, in Norwegian — or leave array empty"]}

Score is 1–6 (Norwegian dice). Be encouraging.${vocabList ? `\n\nSTUDENT'S VOCABULARY — use these words and their natural inflections. Basic grammatical words (articles, prepositions, common verbs) are always fine:\n${vocabList}` : ""}`;
}

// Same keyboard check as BottomNav (which hides then); offset covers browsers
// where the keyboard overlays the page instead of resizing it.
function useKeyboard() {
  const [state, setState] = useState({ open: false, offset: 0, height: 0 });
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setState({
      open: vv.height < window.screen.height * 0.75,
      offset: Math.max(0, window.innerHeight - vv.height - vv.offsetTop),
      height: vv.height,
    });
    update();
    window.addEventListener("resize", update);
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      window.removeEventListener("resize", update);
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
  return state;
}

export default function RollespillScreen({ words, onBack, speak, screen, showWords, onNav, onGameComplete }) {
  const lang      = getActiveLang();
  const SCENARIOS = getScenarios(lang.id);
  const FALLBACK_OPTIONS = getFallback(lang.id);
  const [phase, setPhase]           = useState("select");
  const [scenario, setScenario]     = useState(null);
  const [messages, setMessages]     = useState([]);
  const [apiHistory, setApiHistory] = useState([]);
  const [options, setOptions]       = useState([]);
  const [turn, setTurn]             = useState(0);
  const [result, setResult]         = useState(null);
  const [busy, setBusy]             = useState(false);
  const [freeText, setFreeText]     = useState("");
  const [loadError, setLoadError]   = useState(false);
  const [loadErrorMsg, setLoadErrorMsg] = useState("");
  const [showNo, setShowNo]         = useState(true);
  const [failedTurn, setFailedTurn] = useState(null);
  const keyboard = useKeyboard();
  const chatRef  = useRef(null);

  const profile = loadUserProfile();
  const nav = <BottomNav screen={screen} showWords={showWords} onNav={onNav} />;
  const abortRef = useRef(null);

  // One level up: loading and result go to the scenario list, select and play leave the screen.
  const goUp = () => {
    if (phase === "select" || phase === "play") { onBack(); return; }
    abortRef.current?.abort();
    setPhase("select");
  };
  const answered = phase === "play" ? messages.filter(m => m.role === "user").length : 0;
  const [requestBack, exitDialog] = useExitConfirm(goUp, answered, true, EXIT_ROUND);

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => {
    const chat = chatRef.current;
    if (chat) chat.scrollTop = chat.scrollHeight;
  }, [phase, messages, options, busy, failedTurn, showNo, keyboard]);

  const callClaude = async (history, sc) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    let res;
    try {
      res = await proxyFetch({
        max_tokens: 600,
        system: systemPrompt(sc, profile, words, lang),
        messages: history,
      }, { signal: controller.signal });
    } catch (e) {
      // proxyFetch's own timeout also rejects with AbortError. Only our abort
      // means the player left; a timeout must reach the error state.
      if (e.name === "AbortError" && !controller.signal.aborted) throw new Error("timeout", { cause: e });
      throw e;
    }
    const data = await res.json();
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { userText: apiErrorText(data, res.status) });
    const text = data.content?.find(b => b.type === "text")?.text || "";
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("parse: no JSON in response");
    return JSON.parse(match[0]);
  };

  const startScenario = async (sc) => {
    setScenario(sc);
    setPhase("loading");
    setMessages([]);
    setOptions([]);
    setTurn(0);
    setResult(null);
    setFailedTurn(null);
    setLoadError(false);
    setLoadErrorMsg("");

    const initHistory = [{ role: "user", content: "Start the scenario. Greet me as the customer arrives." }];
    try {
      const parsed = await callClaude(initHistory, sc);
      if (!parsed.reply_fr) throw new Error("parse: no reply");
      setApiHistory([...initHistory, { role: "assistant", content: parsed.reply_fr }]);
      setMessages([{ role: "assistant", fr: parsed.reply_fr, no: parsed.reply_no }]);
      setOptions(parsed.options?.length ? parsed.options : FALLBACK_OPTIONS);
      setTurn(1);
      setPhase("play");
      speak(parsed.reply_fr, 0.85);
    } catch (e) {
      if (e.name === "AbortError") return;
      setLoadErrorMsg(e.userText || SERVICE_UNREACHABLE_MSG);
      setLoadError(true);
    }
  };

  const pickOption = (opt) => {
    if (busy) return;
    const newMsg     = { role: "user", fr: opt.fr, no: opt.no };
    const newMsgs    = [...messages, newMsg];
    const newHistory = [...apiHistory, { role: "user", content: opt.fr }];
    setMessages(newMsgs);
    sendTurn(newMsgs, newHistory);
  };

  const sendTurn = async (newMsgs, newHistory) => {
    setBusy(true);
    setFailedTurn(null);
    setOptions([]);

    try {
      const parsed = await callClaude(newHistory, scenario);
      const isDone = parsed.done && turn >= MAX_TURNS - 1;

      if (isDone) {
        setResult(parsed);
        logGameSession(turn);
        for (let i = 0; i < turn; i++) logDailyAnswer("vocab");
        if (onGameComplete) onGameComplete();
        setPhase("result");
      } else {
        if (!parsed.reply_fr) throw new Error("parse: no reply");
        const replyFr = parsed.reply_fr;
        const replyNo = parsed.reply_no || "";
        const updHistory = [...newHistory, { role: "assistant", content: replyFr }];
        setApiHistory(updHistory);
        setMessages([...newMsgs, { role: "assistant", fr: replyFr, no: replyNo }]);
        setOptions(parsed.options?.length ? parsed.options : FALLBACK_OPTIONS);
        setTurn(t => t + 1);
        speak(replyFr, 0.85);
      }
    } catch (e) {
      if (e.name === "AbortError") return;
      setApiHistory(newHistory);
      setOptions(FALLBACK_OPTIONS);
      setFailedTurn({ msgs: newMsgs, history: newHistory, reason: e.userText });
    }
    setBusy(false);
  };

  // ── Select ──────────────────────────────────────────────────────────────────
  if (phase === "select") return (
    <div style={{ minHeight: "100dvh", background: "var(--bg)", display: "flex", flexDirection: "column" }}>
      <div style={{ padding: "56px 22px 20px" }}>
        <button onClick={onBack} style={{ background: "none", border: "none", color: "var(--text-subtle)", fontSize: "var(--ex-small-size)", cursor: "pointer", fontFamily: "var(--font-body)", marginBottom: 12, padding: "0 8px 0 0", minHeight: 44 }}>← Tilbake</button>
        <div style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 500, color: "var(--text)" }}>Rollespill</div>
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontFamily: "var(--font-body)", marginTop: 4 }}>Velg en situasjon og snakk med {tutorName()}</div>
      </div>
      <div style={{ flex: 1, padding: "0 22px 100px", display: "flex", flexDirection: "column", gap: 10 }}>
        {SCENARIOS.map(sc => (
          <button key={sc.id} onClick={() => startScenario(sc)}
            style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 18, padding: "18px 20px", textAlign: "left", cursor: "pointer", display: "flex", alignItems: "center", gap: 16 }}>
            <span style={{ fontSize: 34, flexShrink: 0 }}>{sc.icon}</span>
            <div>
              <div style={{ fontFamily: "var(--font-display)", fontSize: 17, fontWeight: 500, color: "var(--text)" }}>{sc.label}</div>
              <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 3, fontFamily: "var(--font-body)" }}>{sc.desc}</div>
            </div>
          </button>
        ))}
      </div>
      {nav}
    </div>
  );

  // ── Loading ─────────────────────────────────────────────────────────────────
  if (phase === "loading") {
    if (loadError) return (
      <div style={{ minHeight: "100dvh", background: "var(--bg)", display: "flex", flexDirection: "column" }}>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 32 }}>
          <span style={{ fontSize: 52 }}>{scenario?.icon}</span>
          <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text-subtle)", fontFamily: "var(--font-body)", textAlign: "center" }}>Kunne ikke koble til {tutorName()} 😔</div>
          {loadErrorMsg && <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontFamily: "var(--font-body)", textAlign: "center", maxWidth: 320 }}>{loadErrorMsg}</div>}
          <PrimaryButton onClick={() => startScenario(scenario)}>Prøv igjen</PrimaryButton>
          <GhostButton onClick={() => setPhase("select")} style={{ padding: "10px 20px", minHeight: 44, fontSize: "var(--ex-small-size)" }}>← Velg scenario</GhostButton>
        </div>
        {nav}
      </div>
    );
    return <LoadingState icon={scenario?.icon} label={`${tutorName()} forbereder seg…`} bottomNav={nav} />;
  }

  // ── Result ──────────────────────────────────────────────────────────────────
  if (phase === "result") {
    const score = Math.min(6, Math.max(1, result?.score || 4));
    const dice  = ["⚀","⚁","⚂","⚃","⚄","⚅"][score - 1];
    return (
      <>
      <GameResult
        icon={dice}
        title={`${score} / 6`}
        subtitle={result?.comment}
        primary={{ label: "Spill igjen", onClick: () => startScenario(scenario) }}
        secondary={{ label: "Velg scenario", onClick: () => setPhase("select") }}
        bottomNav={nav}
      >
        {result?.corrections?.filter(Boolean).map((c, i) => (
          <div key={i} style={{ width: "100%", maxWidth: 320, fontSize: "var(--ex-body-size)", color: "var(--text)", background: "var(--color-error-bg)", border: "1px solid var(--color-error-border)", borderRadius: 10, padding: "10px 14px", fontFamily: "var(--font-body)", lineHeight: 1.6 }}>⚠ {c}</div>
        ))}
      </GameResult>
      {exitDialog}
      </>
    );
  }

  // ── Play ────────────────────────────────────────────────────────────────────
  const noToggle = (
    <button
      onClick={() => setShowNo(v => !v)}
      title={showNo ? "Skjul norsk" : "Vis norsk"}
      aria-label={showNo ? "Skjul norsk" : "Vis norsk"}
      aria-pressed={showNo}
      className="press"
      style={{
        background: showNo ? "var(--accent-bg)" : "transparent",
        border: `1px solid ${showNo ? "var(--cream)" : "var(--border)"}`,
        borderRadius: 8, minWidth: 44, minHeight: 44, cursor: "pointer",
        fontSize: "var(--ex-body-size)", color: showNo ? "var(--cream)" : "var(--text-subtle)",
        fontFamily: "var(--font-body)", fontWeight: 600,
      }}
    >🇳🇴</button>
  );

  const submitFreeText = () => {
    if (!freeText.trim()) return;
    pickOption({ fr: freeText.trim(), no: "" });
    setFreeText("");
  };

  return (
    <div className="rs-play" style={{ paddingBottom: keyboard.open ? keyboard.offset : `calc(${NAV_H}px + env(safe-area-inset-bottom, 0px))` }}>
      <style>{`@keyframes bounce{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-5px)}}`}</style>

      <GameHeader
        onBack={requestBack}
        backLabel="Avslutt"
        title={scenario?.label}
        icon={scenario?.icon}
        right={<>{noToggle}<CountPill>{turn}/{MAX_TURNS}</CountPill></>}
      />

      <GameProgress total={MAX_TURNS} current={turn} />

      {/* Chat */}
      <div ref={chatRef} className="rs-chat">
        {messages.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
            <div style={{
              maxWidth: "82%",
              background: m.role === "user" ? "var(--accent-bg)" : "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: m.role === "user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
              padding: "12px 16px",
            }}>
              <div style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", fontFamily: "var(--font-body)", lineHeight: 1.45 }}>
                <SpeakableWord text={m.fr} speak={speak} lang={lang.id} />
              </div>
              {showNo && m.no && (
                <div className="rs-translation">{m.no}</div>
              )}
            </div>
          </div>
        ))}

        {busy && (
          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "18px 18px 18px 4px", padding: "14px 18px", display: "flex", gap: 5, alignItems: "center" }}>
              {[0, 1, 2].map(i => (
                <div key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--text-subtle)", animation: `bounce 1s ${i * 0.18}s infinite` }} />
              ))}
            </div>
          </div>
        )}

        {failedTurn && !busy && (
          <div role="alert" className="rs-error">
            <div>Fikk ikke svar fra {tutorName()}.</div>
            {failedTurn.reason && <div>{failedTurn.reason}</div>}
            <PrimaryButton onClick={() => sendTurn(failedTurn.msgs, failedTurn.history)} style={{ minHeight: 44 }}>Prøv igjen</PrimaryButton>
          </div>
        )}
      </div>

      {/* Response options */}
      {options.length > 0 && !busy && (
        <div className="rs-dock">
          <div className="rs-options">
            {options.map((opt, i) => (
              <div key={i} className="rs-option-row">
                <button onClick={() => pickOption(opt)} className="press rs-option">
                  <div lang={lang.id} style={{ fontSize: "var(--ex-body-size)", color: "var(--text)", fontWeight: 500, lineHeight: 1.4 }}>{opt.fr}</div>
                  {showNo && opt.no && (
                    <div className="rs-translation">{opt.no}</div>
                  )}
                </button>
                <SpeakableWord text={opt.fr} speak={speak} lang={lang.id}>{""}</SpeakableWord>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              value={freeText}
              onChange={e => setFreeText(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") submitFreeText(); }}
              placeholder={`eller skriv selv på ${lang.label.toLowerCase()}…`}
              aria-label="Skriv ditt eget svar"
              className="rs-input"
              autoComplete="off" autoCorrect="off" spellCheck={false}
            />
            <button
              onClick={submitFreeText}
              aria-label="Send svaret"
              className="press"
              style={{ minWidth: 48, minHeight: 48, background: freeText.trim() ? "var(--cream)" : "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, fontSize: 18, cursor: "pointer", color: freeText.trim() ? "var(--on-accent)" : "var(--text-subtle)", transition: "all 0.15s" }}
            >→</button>
          </div>
        </div>
      )}

      {nav}
      {exitDialog}
    </div>
  );
}
