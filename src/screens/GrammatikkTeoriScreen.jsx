import { proxyFetch } from "../api.js";
import { KEY_REQUIRED_TEXT, isKeyRequired } from "../device-key/keyRequired.js";
import { useState, useRef } from "react";
import BottomNav from "../components/BottomNav.jsx";
import { getActiveLang } from "../languages/index.js";
import { TutorAnimated } from "../components/Tutor/Tutor.jsx";
import SpeakableWord from "../components/frame/SpeakableWord.jsx";
import { useBackHandler } from "../components/frame/backGuard.js";

// ─── Lesson data ─────────────────────────────────────────────────────────────


// ─── Lesson card ─────────────────────────────────────────────────────────────

function LessonCard({ lesson, onOpen }) {
  return (
    <button onClick={() => onOpen(lesson)}
      style={{ display: "flex", alignItems: "center", gap: 14, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "14px 16px", cursor: "pointer", fontFamily: "var(--font-body)", textAlign: "left", width: "100%", transition: "background 0.15s" }}
      onMouseEnter={e => { e.currentTarget.style.background = "rgba(230,211,168,0.06)"; }}
      onMouseLeave={e => { e.currentTarget.style.background = "var(--surface)"; }}>
      <div style={{ width: 42, height: 42, borderRadius: 12, background: lesson.color + "22", border: `1px solid ${lesson.color}44`, display: "grid", placeItems: "center", fontSize: 20, flexShrink: 0 }}>
        {lesson.icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: "var(--ex-body-size)", fontWeight: 600, color: "var(--text)", fontFamily: "var(--font-display)", lineHeight: 1.4 }}>{lesson.title}</div>
        <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", marginTop: 2, lineHeight: 1.4 }}>{lesson.subtitle}</div>
      </div>
      <div style={{ color: "var(--cream-deep)", fontSize: 16, flexShrink: 0 }}>›</div>
    </button>
  );
}

// ─── Section renderers ────────────────────────────────────────────────────────

const BODY = { margin: 0, fontSize: "var(--ex-body-size)", color: "var(--text)", lineHeight: 1.7 };
const LABEL = { fontSize: "var(--ex-small-size)", color: "var(--text)", marginBottom: 6, fontWeight: 700 };
// The lesson colour only marks the edge; as text colour it is unreadable in light mode.
const headingStyle = (accentColor) => ({ ...LABEL, fontSize: "var(--ex-body-size)", borderLeft: `4px solid ${accentColor}`, paddingLeft: 8 });

// Table cells carry notes such as "(mask.)" and "il/elle"; neither is read aloud as written.
const spokenText = (fr) => fr.replace(/\s*\([^)]*\)/g, "").replace(/\//g, ", ").trim();

function SectionBlock({ section, accentColor }) {
  const blockStyle = { borderRadius: 12, padding: "12px 14px", marginBottom: 14 };

  if (section.type === "text") return (
    <div>
      {section.heading && <div style={headingStyle(accentColor)}>{section.heading}</div>}
      {section.body && <p style={{ ...BODY, marginBottom: 8 }}>{section.body}</p>}
      {section.items && (
        <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
          {section.items.map((item, i) => <li key={i} style={BODY}>{item}</li>)}
        </ul>
      )}
    </div>
  );

  if (section.type === "comparison") return (
    <div>
      {section.heading && <div style={headingStyle(accentColor)}>{section.heading}</div>}
      {section.body && <p style={{ ...BODY, marginBottom: 8 }}>{section.body}</p>}
      {section.pairs && (
        <div style={{ display: "flex", flexDirection: "column", gap: 0, border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden" }}>
          {section.pairs.map((pair, i) => (
            <div key={i} style={{ display: "flex", borderBottom: i < section.pairs.length - 1 ? "1px solid var(--border)" : "none" }}>
              <div style={{ flex: 1, minWidth: 0, padding: "4px 8px", fontSize: "var(--ex-body-size)", fontWeight: 600, lineHeight: 1.4, overflowWrap: "break-word", color: "var(--text)", borderRight: "1px solid var(--border)", background: "var(--accent-bg)" }}>
                <SpeakableWord text={spokenText(pair.fr)}>{pair.fr}</SpeakableWord>
              </div>
              <div style={{ flex: 1, minWidth: 0, alignSelf: "center", padding: "8px 10px", fontSize: "var(--ex-small-size)", lineHeight: 1.4, overflowWrap: "break-word", color: "var(--text-subtle)" }}>{pair.no}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  if (section.type === "tip") return (
    <div style={{ ...blockStyle, background: "var(--accent-bg)", border: "1px solid var(--border)" }}>
      <div style={LABEL}>💡 Tips</div>
      <p style={BODY}>{section.body}</p>
    </div>
  );

  if (section.type === "warning") return (
    <div style={{ ...blockStyle, background: "rgba(225,112,85,0.06)", border: "1px solid rgba(225,112,85,0.2)" }}>
      <div style={LABEL}>⚠️ {section.heading || "Merk"}</div>
      {section.body && <p style={{ ...BODY, marginBottom: 8 }}>{section.body}</p>}
      {section.items && (
        <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 5 }}>
          {section.items.map((item, i) => <li key={i} style={BODY}>{item}</li>)}
        </ul>
      )}
    </div>
  );

  if (section.type === "note") return (
    <div style={{ ...blockStyle, background: "rgba(100,150,200,0.07)", border: "1px solid rgba(100,150,200,0.2)" }}>
      <div style={LABEL}>📌 Merk</div>
      <p style={BODY}>{section.body}</p>
    </div>
  );

  return null;
}

// ─── Inline Ask ───────────────────────────────────────────────────────────────

function InlineAsk({ lesson, tutorName, isOnline }) {
  const [question, setQuestion] = useState("");
  const [exchanges, setExchanges] = useState([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);

  const ask = async () => {
    const q = question.trim();
    if (!q || loading) return;
    setQuestion("");
    setExchanges(prev => [...prev, { q, a: null }]);
    setLoading(true);
    try {
      const res = await proxyFetch({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 600,
          system: `Du er ${tutorName}, en vennlig og tålmodig ${getActiveLang().nameNo}tutor. Eleven leser om «${lesson.title}» (${lesson.subtitle}) i læringsappen sin. Svar på norsk, kort og pedagogisk, maks 4-5 setninger. Sammenlign gjerne med norsk der det er naturlig. Ikke bruk fagterminologi uten å forklare den. Eleven har dysleksi og er A1/A2-nivå.`,
          messages: exchanges
            .filter(e => e.a)
            .flatMap(e => [
              { role: "user", content: e.q },
              { role: "assistant", content: e.a },
            ])
            .concat([{ role: "user", content: q }]),
        });
      const data = await res.json();
      const text = data.content?.find(b => b.type === "text")?.text || (isKeyRequired(data) ? KEY_REQUIRED_TEXT : "Beklager, noe gikk galt.");
      setExchanges(prev => prev.map((e, i) => i === prev.length - 1 ? { ...e, a: text } : e));
    } catch {
      setExchanges(prev => prev.map((e, i) => i === prev.length - 1 ? { ...e, a: "Fikk ikke kontakt med serveren. Sjekk internettforbindelsen." } : e));
    }
    setLoading(false);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  return (
    <div style={{ borderTop: "1px solid var(--border)", paddingTop: 20, marginTop: 8 }}>
      <div style={{ ...LABEL, marginBottom: 12 }}>
        Spør {tutorName}
      </div>

      {exchanges.map((ex, i) => (
        <div key={i} style={{ marginBottom: 14 }}>
          <div style={{ background: "rgba(230,211,168,0.08)", borderRadius: "10px 10px 4px 10px", padding: "10px 12px", fontSize: "var(--ex-body-size)", color: "var(--text)", lineHeight: 1.6, marginBottom: 8 }}>
            {ex.q}
          </div>
          {ex.a ? (
            <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "4px 10px 10px 10px", padding: "10px 12px", fontSize: "var(--ex-body-size)", color: "var(--text)", lineHeight: 1.7 }}>
              {ex.a}
            </div>
          ) : (
            <div style={{ padding: "10px 12px", fontSize: "var(--ex-small-size)", color: "var(--text-subtle)" }}>
              {tutorName} skriver...
            </div>
          )}
        </div>
      ))}

      {!isOnline ? (
        <div style={{ fontSize: "var(--ex-small-size)", lineHeight: 1.4, color: "var(--text-subtle)", padding: "10px 0" }}>
          Ingen internettforbindelse — kan ikke spørre {tutorName} nå.
        </div>
      ) : (
        <div style={{ display: "flex", gap: 8 }}>
          <input
            ref={inputRef}
            value={question}
            onChange={e => setQuestion(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(); } }}
            placeholder={`Spør om ${lesson.title}…`}
            disabled={loading}
            style={{ flex: 1, minWidth: 0, minHeight: 44, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 12, padding: "11px 14px", fontSize: "var(--ex-body-size)", color: "var(--text)", fontFamily: "var(--font-body)", outline: "none", opacity: loading ? 0.6 : 1 }}
          />
          <button onClick={ask} disabled={!question.trim() || loading}
            style={{ background: question.trim() && !loading ? "var(--cream)" : "rgba(230,211,168,0.12)", border: "none", borderRadius: 12, color: question.trim() && !loading ? "var(--bg)" : "var(--text-subtle)", padding: "11px 16px", minHeight: 44, fontFamily: "var(--font-body)", fontWeight: 600, fontSize: "var(--ex-small-size)", cursor: question.trim() && !loading ? "pointer" : "default", flexShrink: 0 }}>
            Send
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Lesson detail view ───────────────────────────────────────────────────────

function LessonView({ lesson, tutorPrefs, onBack, isOnline, screen, showWords, onNav }) {
  const tutorName = tutorPrefs?.tutorName || "Henri";
  const persona = tutorPrefs?.tutorPersona || "henri";

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)", paddingBottom: 66 }}>
      <div style={{ borderBottom: "1px solid var(--border)", background: "var(--surface)", padding: "14px 16px", display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
        <button onClick={onBack} style={{ background: "none", border: "none", color: "var(--cream-deep)", fontSize: "var(--ex-small-size)", cursor: "pointer", fontFamily: "var(--font-body)", flexShrink: 0, minHeight: 44 }}>← Tilbake</button>
        <div style={{ flex: 1, textAlign: "center" }}>
          <span style={{ fontSize: 16 }}>{lesson.icon}</span>
          <span style={{ fontSize: "var(--ex-body-size)", fontFamily: "var(--font-display)", marginLeft: 6, color: "var(--text)" }}>{lesson.title}</span>
        </div>
        <div style={{ width: 60 }} />
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px 32px" }}>
        {/* Tutor intro */}
        <div style={{ display: "flex", gap: 12, marginBottom: 22 }}>
          <div style={{ flexShrink: 0, marginTop: 2 }}>
            <TutorAnimated persona={persona} emotion="reading" accessory={persona === "henri" ? "book" : "book"} crop="face" size={48} title={tutorName} />
          </div>
          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "4px 14px 14px 14px", padding: "12px 14px", flex: 1 }}>
            <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 4 }}>{tutorName}</div>
            <p style={BODY}>{lesson.tutorIntro}</p>
          </div>
        </div>

        {/* Lesson heading */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ ...headingStyle(lesson.color), fontSize: "var(--ex-small-size)", fontWeight: 600, lineHeight: 1.4 }}>{lesson.subtitle}</div>
          <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 26, color: "var(--text)", fontWeight: 500 }}>{lesson.title}</h1>
        </div>

        {/* Sections */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {lesson.sections.map((section, i) => (
            <SectionBlock key={i} section={section} accentColor={lesson.color} />
          ))}
        </div>

        {/* Ask tutor */}
        <div style={{ marginTop: 28 }}>
          <InlineAsk lesson={lesson} tutorName={tutorName} isOnline={isOnline} />
        </div>
      </div>

      <BottomNav screen={screen} showWords={showWords} onNav={onNav} />
    </div>
  );
}

// ─── Languages without lessons yet ───────────────────────────
function NoTheory({ lang, onBack, screen, showWords, onNav }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)" }}>
      <div style={{ borderBottom: "1px solid var(--border)", background: "var(--surface)", padding: "8px 16px", flexShrink: 0 }}>
        <button onClick={onBack} style={{ background: "none", border: "none", color: "var(--cream-deep)", fontSize: 16, cursor: "pointer", fontFamily: "var(--font-body)", minHeight: 44, padding: 0 }}>← Tilbake</button>
      </div>
      <div style={{ flex: 1, padding: "32px 24px", textAlign: "center", fontSize: 17, lineHeight: 1.7 }}>
        <h1 style={{ fontSize: 20, margin: "0 0 12px" }}>Grammatikkteori</h1>
        <p style={{ margin: 0 }}>Teori på {lang.nameNo} kommer senere.</p>
      </div>
      <BottomNav screen={screen} showWords={showWords} onNav={onNav} />
    </div>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function GrammatikkTeoriScreen({ onBack, tutorPrefs, isOnline, screen, showWords, onNav }) {
  const [openLesson, setOpenLesson] = useState(null);
  useBackHandler(() => { if (openLesson) setOpenLesson(null); else onBack(); return true; });
  const lang = getActiveLang();
  const tutorName = tutorPrefs?.tutorName || "Henri";
  const persona = tutorPrefs?.tutorPersona || "henri";

  if (!lang.grammarLessons.length) {
    return <NoTheory lang={lang} onBack={onBack} screen={screen} showWords={showWords} onNav={onNav} />;
  }

  if (openLesson) {
    return (
      <LessonView
        lesson={openLesson}
        tutorPrefs={tutorPrefs}
        isOnline={isOnline}
        onBack={() => setOpenLesson(null)}
        screen={screen}
        showWords={showWords}
        onNav={onNav}
      />
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", background: "var(--app-bg)", fontFamily: "var(--font-body)", color: "var(--text)", paddingBottom: 66 }}>
      <div style={{ borderBottom: "1px solid var(--border)", background: "var(--surface)", boxShadow: "var(--shadow-sm)", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px 10px" }}>
          <button onClick={onBack} style={{ background: "none", border: "none", color: "var(--cream-deep)", fontSize: "var(--ex-small-size)", cursor: "pointer", fontFamily: "var(--font-body)", minHeight: 44, padding: "0 8px" }}>← Tilbake</button>
          <div style={{ fontSize: "var(--ex-body-size)", fontWeight: 500 }}>Grammatikkteori</div>
          <div style={{ width: 70 }} />
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto" }}>
        {/* Tutor welcome */}
        <div style={{ padding: "20px 16px 8px" }}>
          <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
            <div style={{ flexShrink: 0 }}>
              <TutorAnimated persona={persona} emotion="waving" accessory={persona === "henri" ? "book" : "book"} crop="face" size={52} title={tutorName} />
            </div>
            <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: "4px 14px 14px 14px", padding: "12px 14px", flex: 1 }}>
              <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-subtle)", fontWeight: 600, marginBottom: 4 }}>{tutorName}</div>
              <p style={BODY}>
                {lang.theoryIntro}
              </p>
            </div>
          </div>

          <div style={{ fontSize: "var(--ex-small-size)", color: "var(--text-muted)", marginBottom: 10 }}>
            {lang.grammarLessons.length} temaer
          </div>
        </div>

        {/* Lesson list */}
        <div style={{ padding: "0 16px 24px", display: "flex", flexDirection: "column", gap: 8 }}>
          {lang.grammarLessons.map(lesson => (
            <LessonCard key={lesson.id} lesson={lesson} onOpen={setOpenLesson} />
          ))}
        </div>
      </div>

      <BottomNav screen={screen} showWords={showWords} onNav={onNav} />
    </div>
  );
}
