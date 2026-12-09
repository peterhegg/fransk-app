import { describe, it, expect, vi, beforeEach } from "vitest";

const net = { fetch: vi.fn() };
vi.mock("../api.js", async (orig) => ({ ...(await orig()), proxyFetch: (...a) => net.fetch(...a) }));

const {
  personaSystemPrompt, buildTurnMessages, parseTurnReply, parseFeedback, buildFeedbackTranscript,
  requestTurn, requestFeedback, TURN_MODEL, FEEDBACK_MODEL, FEEDBACK_FALLBACK_MODEL, OPENING, PERSONA_NAME, SimulatorError,
} = await import("./simulator.js");
const { loadInterviewSessions, logInterviewSession, appendSession, sessionStats, SESSIONS_KEY } = await import("./progress.js");

const ok = (text) => ({ ok: true, status: 200, json: async () => ({ content: [{ type: "text", text }] }) });
const fail = (status, error = "x") => ({ ok: false, status, json: async () => ({ error }) });

beforeEach(() => { net.fetch.mockReset(); localStorage.clear(); });

describe("persona prompt", () => {
  it("is explicitly fictional and never names a real author", () => {
    const p = personaSystemPrompt("A2");
    expect(p).toContain("FICTIONAL");
    expect(p).toContain(PERSONA_NAME);
    expect(p).not.toMatch(/houellebecq/i);
    expect(p).toMatch(/never invent quotes attributed to real people/i);
  });
  it("switches level rules and stays under the Worker system cap", () => {
    expect(personaSystemPrompt("A2")).toContain("LEVEL A2");
    expect(personaSystemPrompt("B1")).toContain("LEVEL B1");
    expect(personaSystemPrompt("zz")).toContain("LEVEL A2");
    expect(personaSystemPrompt("B1").length).toBeLessThan(6000);
  });
});

describe("buildTurnMessages", () => {
  const h = (n) => Array.from({ length: n }, (_, i) => (i % 2 === 0
    ? { role: "assistant", fr: `r${i}`, no: `n${i}` }
    : { role: "user", fr: `u${i}` }));
  it("starts with a user message, alternates, and encodes assistant turns as JSON", () => {
    const m = buildTurnMessages([{ role: "assistant", ...OPENING }, { role: "user", fr: "Bonjour" }]);
    expect(m[0].role).toBe("user");
    expect(m.map(x => x.role)).toEqual(["user", "assistant", "user"]);
    expect(JSON.parse(m[1].content)).toEqual({ reply: OPENING.fr, no: OPENING.no });
    expect(m[2].content).toBe("Bonjour");
  });
  it("caps the window below the Worker limit and never starts on an assistant turn", () => {
    for (const n of [3, 15, 16, 17, 30]) {
      const m = buildTurnMessages(h(n));
      expect(m.length).toBeLessThanOrEqual(16);
      expect(m[0].role).toBe("user");
    }
  });
});

describe("parseTurnReply", () => {
  it("parses clean JSON, fenced JSON and surrounding text", () => {
    expect(parseTurnReply('{"reply":"Oui.","no":"Ja."}')).toEqual({ fr: "Oui.", no: "Ja." });
    expect(parseTurnReply('```json\n{"reply":"Oui.","no":"Ja."}\n```')).toEqual({ fr: "Oui.", no: "Ja." });
    expect(parseTurnReply('Voici: {"reply":"Oui.","no":"Ja."}')).toEqual({ fr: "Oui.", no: "Ja." });
  });
  it("recovers a reply from truncated JSON", () => {
    expect(parseTurnReply('{"reply":"Le matin, surtout.","no":"Om morgenen, he')).toEqual({ fr: "Le matin, surtout.", no: "" });
    expect(parseTurnReply('{"reply":"Il dit \\"non\\".","no":"Han sier nei.')).toEqual({ fr: 'Il dit "non".', no: "" });
  });
  it("accepts plain text and rejects empty or broken output", () => {
    expect(parseTurnReply("Bonjour.")).toEqual({ fr: "Bonjour.", no: "" });
    expect(parseTurnReply("")).toBeNull();
    expect(parseTurnReply("{ not json at all")).toBeNull();
  });
});

describe("requestTurn", () => {
  it("uses Haiku and returns the parsed reply", async () => {
    net.fetch.mockResolvedValue(ok('{"reply":"Le soir.","no":"Om kvelden."}'));
    const r = await requestTurn({ level: "A2", history: [{ role: "assistant", ...OPENING }, { role: "user", fr: "Quand écrivez-vous ?" }] });
    expect(r).toEqual({ fr: "Le soir.", no: "Om kvelden." });
    const body = net.fetch.mock.calls[0][0];
    expect(body.model).toBe(TURN_MODEL);
    expect(body.max_tokens).toBeLessThanOrEqual(400);
    expect(body.messages.at(-1)).toEqual({ role: "user", content: "Quand écrivez-vous ?" });
  });
  it("maps rate limit / budget / server errors to Norwegian messages", async () => {
    net.fetch.mockResolvedValue(fail(429, "Daily budget reached"));
    await expect(requestTurn({ level: "A2", history: [] })).rejects.toMatchObject({ status: 429, message: expect.stringContaining("Daglig grense") });
    net.fetch.mockResolvedValue(fail(502));
    await expect(requestTurn({ level: "A2", history: [] })).rejects.toMatchObject({ status: 502 });
  });
  it("turns network failures into a readable error", async () => {
    net.fetch.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(requestTurn({ level: "A2", history: [] })).rejects.toBeInstanceOf(SimulatorError);
  });
  it("rethrows aborts untouched", async () => {
    const abort = Object.assign(new Error("aborted"), { name: "AbortError" });
    net.fetch.mockRejectedValue(abort);
    await expect(requestTurn({ level: "A2", history: [] })).rejects.toBe(abort);
  });
});

describe("feedback", () => {
  const turns = [
    { role: "assistant", fr: "Posez votre question." },
    { role: "user", fr: "Quand vous écrivez le roman ?" },
    { role: "assistant", fr: "Le matin." },
    { role: "user", fr: "Je suis aller chez vous hier" },
  ];
  const good = JSON.stringify({
    praise: "Du holdt samtalen i gang.",
    corrections: [
      { said: "Je suis aller chez vous hier", better: "Je suis allé chez vous hier", why: "Partisipp: allé." },
      { said: "Quand vous écrivez le roman ?", better: "Quand écrivez-vous le roman ?", why: "Omvendt ordstilling i spørsmål." },
    ],
    next: "Øv på partisipp.",
  });

  it("keeps real corrections, at most three", () => {
    const fb = parseFeedback(good, turns.filter(t => t.role === "user").map(t => t.fr));
    expect(fb.corrections).toHaveLength(2);
    expect(fb.praise).toMatch(/samtalen/);
  });
  it("drops invented quotes and no-op corrections; limits to 3", () => {
    const many = JSON.stringify({
      praise: "ok",
      corrections: [
        { said: "something never said", better: "x", why: "y" },
        { said: "Je suis aller", better: "Je suis aller", why: "same" },
        ...["a", "b", "c", "d"].map(l => ({ said: "Je suis aller chez vous hier", better: `Je suis allé ${l}`, why: "w" })),
      ],
    });
    const fb = parseFeedback(many, ["Je suis aller chez vous hier"]);
    expect(fb.corrections).toHaveLength(3);
    expect(fb.corrections.every(c => c.said === "Je suis aller chez vous hier")).toBe(true);
  });
  it("ignores accent/case differences when matching the quote", () => {
    const fb = parseFeedback(JSON.stringify({ praise: "p", corrections: [{ said: "je suis alle", better: "je suis allé", why: "w" }] }), ["Je suis aller chez vous"]);
    expect(fb.corrections).toHaveLength(0);
    const fb2 = parseFeedback(JSON.stringify({ praise: "p", corrections: [{ said: "JE SUIS ALLER", better: "je suis allé", why: "w" }] }), ["Je suis aller chez vous"]);
    expect(fb2.corrections).toHaveLength(1);
  });
  it("returns null for unparseable output", () => {
    expect(parseFeedback("nope", [])).toBeNull();
    expect(parseFeedback("{bad", [])).toBeNull();
    expect(parseFeedback("{}", [])).toBeNull();
  });
  it("transcript stays under the Worker content cap and starts on a learner line", () => {
    const long = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", fr: "mot ".repeat(100) }));
    const t = buildFeedbackTranscript(long);
    expect(t.length).toBeLessThanOrEqual(3600);
    expect(t.startsWith("L:")).toBe(true);
  });
  it("uses Sonnet, then falls back to Haiku on a server error", async () => {
    net.fetch.mockResolvedValueOnce(fail(502)).mockResolvedValueOnce(ok(good));
    const fb = await requestFeedback({ turns });
    expect(fb.corrections).toHaveLength(2);
    expect(net.fetch.mock.calls.map(c => c[0].model)).toEqual([FEEDBACK_MODEL, FEEDBACK_FALLBACK_MODEL]);
  });
  it("does not retry on rate limit or budget errors", async () => {
    net.fetch.mockResolvedValue(fail(429, "Too Many Requests"));
    await expect(requestFeedback({ turns })).rejects.toMatchObject({ status: 429 });
    expect(net.fetch).toHaveBeenCalledTimes(1);
  });
});

describe("session log", () => {
  it("appends and caps sessions, and computes stats", () => {
    const a = logInterviewSession({ level: "A2", turns: 5, voiceTurns: 2, corrections: 3, durationSec: 301.6, hadFeedback: true }, 1000);
    expect(a).toHaveLength(1);
    expect(loadInterviewSessions()[0]).toMatchObject({ t: 1000, level: "A2", turns: 5, durationSec: 302 });
    let list = [];
    for (let i = 0; i < 70; i++) list = appendSession(list, { t: i, turns: 1 });
    expect(list).toHaveLength(60);
    expect(list[0].t).toBe(10);
    expect(sessionStats(list)).toMatchObject({ count: 60, turns: 60, last: 69 });
    expect(sessionStats([])).toEqual({ count: 0, turns: 0, last: null });
  });
  it("tolerates corrupt storage", () => {
    localStorage.setItem(SESSIONS_KEY, "garbage");
    expect(loadInterviewSessions()).toEqual([]);
    localStorage.setItem(SESSIONS_KEY, '{"a":1}');
    expect(loadInterviewSessions()).toEqual([]);
  });
});
