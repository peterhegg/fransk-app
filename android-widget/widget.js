// Språkappen on the Home screen, in the app's own look: cream paper, white cards with a hairline rim,
// serif numerals over soft labels, a thin goal bar. It shows the streak, the time left today and today's answers.
// The widget makes its own id and asks the app's Worker for data under it. The app takes the widget as its own
// when "Koble widget" is chosen in it, and from then on syncs its data under that id. Nothing is typed.
// A tap loads again. The widget has no link to the app: a link from the Home screen opens a private browser tab,
// which holds an empty copy of the app and cannot reach the installed one.
const M = Modifier, P = ColorProvider, { Normal, Medium, SemiBold, Bold } = FontWeight, middle = Alignment.CenterVertically, Serif = FontFamily.Serif;
const DATA = "https://fransk-proxy.peterhegg.workers.dev/widget/";
const MINUTES_PER_ANSWER = 0.25;   // the app counts 40 answers as about 10 minutes
const REFRESH = 30;
// The app's own tokens (src/design-system.css) by day and by night: --bg, --surface on it, --border, --text, --text-subtle,
// --cream (the accent of bars and links: red by day, cream by night), --cream-deep, --track, --color-success, --color-streak.
const K = { ground: P("#F4ECDC", "#091526"), card: P("#FFFEFC", "#13243A"), rim: P("#E2DBCC", "#24344A"), ink: P("#1C1816", "#E8EDF5"), soft: P("#6B5E54", "#A9B1BD"),
  accent: P("#B8302A", "#E6D3A8"), deep: P("#8A2420", "#C9B78D"), track: P("#E9E5DF", "#2F3E52"), dot: P("#C8C3BC", "#485669"), good: P("#2A4D3A", "#00C896"), flame: P("#B8302A", "#E8B86D"), spark: P("#E8B86D", "#FFF3D6") };
const FLAME = "M10.4 2.6C11 6 15.6 8 15.6 12.2C15.6 15.2 13.1 17.4 10 17.4C6.9 17.4 4.4 15.2 4.4 12.2C4.4 10.2 5.4 8.6 6.6 7.4C6.9 8.6 7.5 9.3 8.3 9.6C8.1 6.8 8.9 4.4 10.4 2.6Z";
const SPARK = "M10 10.4C10.5 12.1 12.5 13 12.5 14.7C12.5 16.1 11.4 17 10 17C8.6 17 7.5 16.1 7.5 14.7C7.5 13.4 8.7 12.2 10 10.4Z";
const DAYS = ["sø", "ma", "ti", "on", "to", "fr", "lø"];

// from start.js, as they are
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const weekNumber = day => { const thursday = day - (partsOf(day).weekday + 6) % 7 + 3; return 1 + Math.floor((thursday - dayAt(partsOf(thursday).year, 1, 1)) / 7); };

// How wide a text is at a size, as the checks count it, and the first of some wordings that fits a room.
const span = (text, z, serif) => [...String(text)].reduce((a, c) => a + (/\d/.test(c) ? 0.6 : /[A-ZÆØÅ]/.test(c) ? 0.7 : 0.55) + (serif ? 0.1 : 0), 0) * z;
const fit = (forms, z, room) => forms.find(t => span(t, z) <= room * 0.97) ?? forms[forms.length - 1];
// The week as the app writes it: "2027-W03".
const weekKey = day => { const thursday = day - (partsOf(day).weekday + 6) % 7 + 3; return partsOf(thursday).year + "-W" + String(weekNumber(day)).padStart(2, "0"); };
// The next midnight in the zone, also on the 2 days when the clocks change.
const dayEnd = (now, zone) => {
  const p = {}, today = dayOf(now, zone);
  for (const { type, value } of formatOf("en-US", { timeZone: zone, hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" }).formatToParts(new Date(now))) p[type] = +value;
  let t = now - (now % 1000) - ((p.hour * 60 + p.minute) * 60 + p.second) * 1000 + DAY;
  for (let i = 0; i < 6 && dayOf(t - 1, zone) > today; i++) t -= 1800000;
  for (let i = 0; i < 6 && dayOf(t, zone) === today; i++) t += 1800000;
  return t;
};
const age = ms => (ms < 48 * 3600000 ? Math.round(ms / 3600000) + " t siden" : Math.round(ms / DAY) + " d siden");

// What the synced data means at ctx.now. The rules are the app's own (src/habit/streak.js).
const view = ctx => {
  const d = ctx.state.d, zone = ctx.timeZone, today = dayOf(ctx.now, zone);
  if (!d) return null;
  const fresh = dayOf(d.date, zone) === today, goal = d.goal, answers = fresh ? d.answers : 0, session = fresh && d.session;
  const last = dayOf(d.last, zone), known = !isNaN(last), gap = today - last;
  const met = (known && gap === 0) || session || answers >= goal;
  const forgiven = known && gap === 2 && d.freeze !== weekKey(last + 1);   // 1 missed day in a week is forgiven
  const base = !known || gap <= 1 || forgiven ? d.streak : 0;              // else the streak is lost
  const end = dayEnd(ctx.now, zone);
  return { goal, answers, session, met, end, late: end - ctx.now < 3 * 3600000,
    days: met && known && gap !== 0 ? base + 1 : base,                     // met today, before the app has counted it
    share: met ? 1 : answers / goal, minutes: Math.max(1, Math.ceil((goal - answers) * MINUTES_PER_ANSWER)),
    freeUsed: d.freeze === weekKey(today) || (forgiven && weekKey(last + 1) === weekKey(today)) };
};

widget = {
  initialState: { id: null, d: null, at: 0 },
  refreshMinutes: REFRESH,
  leftOut: { small: ["refresh"] },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  async load(ctx) {
    const s = ctx.state;
    if (!/^[a-f0-9]{24}$/.test(s.id ?? "")) s.id = Array.from({ length: 24 }, () => (globalThis.crypto?.getRandomValues ? globalThis.crypto.getRandomValues(new Uint8Array(1))[0] & 15 : Math.floor(Math.random() * 16)).toString(16)).join("");   // this widget's own id, made once and kept
    const r = await fetch(DATA + s.id);
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    if (j?.waiting) { s.d = null; s.at = ctx.now; return; }   // the app has not taken this widget yet, or has not synced for 2 weeks
    if (typeof j?.streak !== "number") throw new Error("Not the app's data");
    s.d = { streak: Math.max(0, Math.round(j.streak)), last: j.lastDate ?? null, freeze: j.freezeWeek ?? null, date: j.date ?? null,
      answers: Math.max(0, Math.round(+j.todayAnswers || 0)), goal: Math.max(1, Math.round(+j.dailyGoal || 40)), session: j.sessionDone === true, log: typeof j.log === "string" ? j.log.slice(-120) : "" };
    s.at = ctx.now;
  },
  // The day turns with no load: the countdown starts again and today's answers are 0.
  timeline(ctx) { const out = []; for (let t = ctx.now, i = 0; i < 3; i++) out.push({ at: (t = dayEnd(t, ctx.timeZone) + 1000), state: {} }); return out; },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.size, s = ctx.state, E = edge(ctx), fs = ctx.fontScale, pad = E - 8, w = W - 2 * E, h = H - 2 * E, v = view(ctx);
    const flat = f === "wide" && H < 160, broad = f === "wide" || f === "large", high = f === "tall" || f === "large", today = dayOf(ctx.now, ctx.timeZone);
    const L = broad && !flat && w >= 300 && h / fs >= 150 ? 15 : 13;   // the size of labels and words
    const sans = z => 1.17 * z * fs, serif = z => 1.25 * z * fs;        // how high a line is
    const soft = (text, m = M, more) => say(text, L, Normal, K.soft, m, more), gapOf = n => Spacer(M.height(n));
    const again = f === "small" ? null : action("refresh");   // a tap on a card loads again, but in small: there a control takes a quarter of the widget at most
    const refresh = f === "small" || W < 200 ? null : IconButton(M.size(20).requiredSize(32), { onClick: action("refresh") }, Icon("arrowClockwise", M.size(20), { tint: K.soft, contentDescription: "Oppdater" }));
    const late = v && s.at && ctx.now - s.at > 2 * REFRESH * 60000 ? " · " + age(ctx.now - s.at) : "";
    const flame = Canvas(M.size(16), { viewport: [20, 20] }, d => { d.drawPath({ path: Path(FLAME), color: K.flame }); d.drawPath({ path: Path(SPARK), color: K.spark }); });
    // The paper and a card of the app on it: white, a hairline rim. A tap on a card loads again.
    const paper = (...cards) => Surface({ color: K.ground, contentColor: K.ink }, Column(M.fillMaxSize().padding(8), { verticalArrangement: Arrangement.spacedBy(8) }, cards));
    const card = (m, ...kids) => { const box = m.background(K.card, WidgetCornerShape).border(1, K.rim, WidgetCornerShape).clip(WidgetCornerShape); return Column((again ? box.clickable(again) : box).padding(pad), kids); };
    const rule = () => HorizontalDivider({ thickness: 1, color: K.rim });
    const headH = Math.max(refresh ? 20 : 16, sans(L)) + 2;
    const head = () => Row(M.fillMaxWidth().heightIn({ min: 16 }), { verticalAlignment: middle }, flame, Spacer(M.width(6)),
      soft("Streak" + (span("Streak" + late, L) <= (w - 22 - (refresh ? 28 : 0)) * 0.97 ? late : ""), M.weight(1)), refresh ? [Spacer(M.width(8)), refresh] : null);
    // The goal bar: a thin track, its fill today's answers of the goal. At 0 only its start is lit.
    const bar = says => { const m = M.fillMaxWidth().height(8).clip(CircleShape).background(K.track);
      return Box(says ? m.semantics({ contentDescription: says }) : m, { contentAlignment: Alignment.CenterStart }, Box(M.fillMaxWidth(Math.max(8 / w, Math.min(1, v ? v.share : 0))).fillMaxHeight().background(v && v.met ? K.good : K.accent, CircleShape))); };
    // A day's share of the goal, from the app's log of the last weeks. A day that is to come is empty.
    const log = s.d?.log ?? "", logEnd = dayOf(s.d?.date, ctx.timeZone), monday = today - (partsOf(today).weekday + 6) % 7;
    const levelOf = day => (day > today ? 0 : day === today ? (!v || v.share <= 0 ? 0 : Math.max(0.25, v.share)) : (+log[log.length - 1 - (logEnd - day)] || 0) / 4);
    // The last 7 days as the app draws them: a broad bar a day, today in the accent. A day with no answers is a dash on the base line.
    const week = tall => { const col = w / 7, thick = Math.min(34, Math.max(8, Math.round(col * 0.62))), days = Array.from({ length: 7 }, (_, i) => today - 6 + i), met = days.filter(day => levelOf(day) >= 1).length;
      return { met, node: Row(M.fillMaxWidth().semantics({ contentDescription: "Mål nådd " + met + " av siste 7 dager" }), { verticalAlignment: Alignment.Bottom }, days.map(day => { const x = levelOf(day), now = day === today, name = DAYS[partsOf(day).weekday];
        return Column(M.weight(1), { horizontalAlignment: Alignment.CenterHorizontally }, Box(M.size(thick, Math.max(6, Math.round(x * tall))).background(now ? K.accent : x > 0 ? K.deep : K.dot, RoundedCornerShape(Math.min(6, thick / 2)))), gapOf(4),
          say(now && col >= 40 ? "i dag" : col >= 17 ? name : name[0].toUpperCase(), 13, now ? Bold : Normal, now ? K.accent : K.soft)); })) }; };
    // The last weeks as a grid of days: a column a week where the card is broad, a row a week where it is narrow.
    const grid = room => { const p = broad ? Math.min(22, Math.floor(room / 7)) : Math.min(w / 7, 26), n = Math.min(12, Math.floor(broad ? w / p : room / p));
      if (broad ? p < 12 : n < 2) return null;
      const first = monday - (n - 1) * 7, data = Array.from({ length: n * 7 }, (_, i) => levelOf(first + i));
      return { n, node: Dots(broad ? M.size(n * p, 7 * p) : M.size(7 * p, n * p), { data, ...(broad ? { rows: 7 } : { columns: 7 }), gap: 0.25, shape: "rounded", color: K.accent, today: today - first }) }; };
    // The second card: the last 7 days and, where the room is, the last weeks.
    const history = room => { const top = sans(L) + 10, names = 4 + sans(13), most = broad ? 56 : 44;
      if (room < top + 24 + names) return null;
      const g = grid(room - top - most - names - 14 - sans(L) - 6), wk = week(Math.max(24, Math.min(most, room - top - names))), label = "Siste 7 dager";
      return [Row(M.fillMaxWidth(), soft(label, M.weight(1)), broad && v ? say(fit(["Mål nådd " + wk.met + " av 7", wk.met + " av 7"], L, w - span(label, L) - 12), L, SemiBold, K.accent) : null), gapOf(10), wk.node,
        g ? [gapOf(14), soft("Siste " + g.n + " uker"), gapOf(6), g.node] : null]; };
    // 2 cards: today's takes the room that the card of the last days leaves.
    const cards = (past, ...kids) => paper(card(past ? M.weight(1).fillMaxWidth() : M.fillMaxSize(), kids), past ? card(M.fillMaxWidth(), past) : null);

    // The app has not taken this widget yet: say what it waits for.
    if (!v) {
      const title = "Ikke koblet", wait = "Venter på appen";
      if (flat) return paper(card(M.fillMaxSize(), Row(M.fillMaxSize(), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) }, say(title, 20, SemiBold, K.ink, M, { fontFamily: Serif }),
        span(title, 20, true) + span(wait, 13) + 52 <= w * 0.97 ? soft(wait, M.weight(1)) : Spacer(M.weight(1)), refresh)));
      const words = w >= 200 ? "Venter på «Koble widget» i appen" : wait, lines = span(words, L) <= w * 0.97 ? 1 : 2;
      const need = z => headH + (span(title, z, true) <= w * 0.97 ? 1 : 2) * serif(z) + 4 + lines * 1.3 * L * fs + 18;
      const z = [34, 28, 22, 20].find(z => span("koblet", z, true) <= w * 0.97 && need(z) <= h) ?? 17;
      return cards(high ? history(h - need(z) - 12 - 2 * pad) : null, head(), gapOf(2), say(title, z, SemiBold, K.ink, M, { fontFamily: Serif, maxLines: 2 }), gapOf(4), soft(words, M, { maxLines: 2 }), Spacer(M.weight(1)), gapOf(10), bar("Ingen svar ennå"));
    }

    // The streak: the number in the app's serif with its noun beside it, as large as the room lets it be.
    const n = String(v.days), noun = v.days === 1 ? "dag" : "dager", nounZ = z => (z >= 44 ? 17 : z >= 28 ? 15 : 13), nounGap = z => (z >= 44 ? 8 : 5);
    const heroWide = z => span(n, z, true) + nounGap(z) + span(noun, nounZ(z)), sizeIn = (room, most) => [48, 44, 34, 28, 22].find(z => z <= most && heroWide(z) <= room * 0.97) ?? 20;
    const parts = z => [say(n, z, SemiBold, K.ink, M.alignByBaseline(), { fontFamily: Serif }), Spacer(M.width(nounGap(z))), say(noun, nounZ(z), Normal, K.soft, M.alignByBaseline())], count = z => Row(parts(z));
    // The time left today: a countdown to midnight under its label, or the word that the goal is met.
    const left = v.met ? "I dag" : "Igjen i dag", clockWide = z => 5.6 * z / 0.97;
    const clock = (z, m = M) => (v.met ? say("Mål nådd", z, SemiBold, K.good, m, { fontFamily: Serif }) : Chronometer(m, { base: v.end, countDown: true, fontSize: z, fontWeight: Medium, fontFamily: Serif, color: v.late ? K.accent : K.ink }));
    // Side by side on 1 base line, the label of the time over it: the row is as high as the number, and higher where the label needs the room.
    const rowHigh = (z, t) => serif(z) + Math.max(0, Math.ceil(sans(L) + 2 - (serif(z) - serif(t) - 0.3 * (z - t) * fs)));
    const duo = room => [[48, 28], [48, 24], [44, 22], [34, 22], [34, 20], [34, 17], [28, 17], [22, 17]].find(([z, t]) => rowHigh(z, t) <= room && heroWide(z) + 12 + Math.max(clockWide(t), span(left, L) / 0.97) <= w) ?? [20, 15];
    const values = (z, t) => Box(M.fillMaxWidth(), Row(M.fillMaxWidth().padding({ top: rowHigh(z, t) - serif(z) }), parts(z), Spacer(M.weight(1)), clock(t, M.alignByBaseline())), soft(left, M.align(Alignment.TopEnd)));
    const answers = v.answers + " av " + v.goal + " svar", todo = room => fit(["ca. " + v.minutes + " min øving igjen", "ca. " + v.minutes + " min igjen", "ca. " + v.minutes + " min"], L, room);
    const caps = Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.SpaceBetween }, soft(answers), v.met ? null : say(todo(w - span(answers, L) - 12), L, SemiBold, K.accent));
    const states = [["Dagens økt", "Økt", v.session ? "Gjort" : "Gjenstår", v.session], ["Ukas fridag", "Fridag", v.freeUsed ? "Brukt" : "Ledig", !v.freeUsed]];

    if (flat) {
      const t = [22, 20, 17].find(z => clockWide(z) <= (w - (refresh ? 28 : 0)) * 0.45) ?? 17, side = Math.max(clockWide(t), span(left, 13) / 0.97);
      const z = sizeIn(w - side - 12 - (refresh ? 28 : 0), Math.min(34, h / (1.25 * fs))), barred = h >= Math.max(serif(z), sans(13) + serif(t)) + 14;
      return paper(card(M.fillMaxSize(), Row(M.fillMaxWidth().weight(1), { verticalAlignment: middle }, count(z), Spacer(M.weight(1)), Column({ horizontalAlignment: Alignment.End }, soft(left), clock(t)), refresh ? [Spacer(M.width(8)), refresh] : null),
        barred ? [gapOf(6), bar(answers)] : null));
    }

    if (f === "small") {
      const t = [24, 22, 20, 17].find(z => clockWide(z) <= w) ?? 15, fixed = sans(13) + serif(t) + 22;
      const headed = sizeIn(w, (h - fixed - headH) / (1.25 * fs)) >= 34, z = sizeIn(w, (h - fixed - (headed ? headH : 0)) / (1.25 * fs));
      return paper(card(M.fillMaxSize(), headed ? [head(), gapOf(2)] : null, count(z), Spacer(M.weight(1)), soft(left), clock(t), gapOf(8), bar(answers)));
    }

    if (f === "wide") {
      // The 2 states as the card's foot: in whole words, smaller if they must be, else in short.
      const wideAt = z => span("Dagens økt Gjenstår", z) + span("Ukas fridag Ledig", z) + 20 <= w * 0.97, S = wideAt(L) ? L : 13, long = wideAt(S);   // by the longest words, so the foot is the same in each state
      const pair = ([name, short, word, good]) => Row({ horizontalArrangement: Arrangement.spacedBy(5) }, say(long ? name : short, S, Normal, K.soft), say(long ? word : word.toLowerCase(), S, SemiBold, good ? K.good : K.ink));
      const foot = 22 + sans(L), more = 17 + sans(S), roomWith = extra => h - headH - foot - extra, all = duo(roomWith(more))[0] >= Math.min(duo(999)[0], 34), [z, t] = duo(roomWith(all ? more : 0));
      return paper(card(M.fillMaxSize(), head(), gapOf(2), values(z, t), Spacer(M.weight(1)), gapOf(8), bar(), gapOf(6), caps,
        all ? [gapOf(8), rule(), gapOf(8), Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.SpaceBetween }, pair(states[0]), pair(states[1]))] : null));
    }

    // Tall and large: the card of today with the 2 states as rows, and a second card with the last days.
    const whole = states.every(x => span(x[0], L) + span(x[2], L) + 10 <= w * 0.97), brief = states.every(x => span(x[1], L) + span(x[2], L) + 10 <= w * 0.97);
    const line = ([name, short, word, good]) => (whole || brief
      ? Row(M.fillMaxWidth(), { verticalAlignment: middle }, say(whole ? name : short, L, Normal, K.ink, M.weight(1)), say(word, L, SemiBold, good ? K.good : K.soft))
      : say(short + " " + word.toLowerCase(), L, Normal, good ? K.good : K.ink));
    if (f === "tall") {
      const t = [28, 24, 22, 20, 17].find(z => clockWide(z) <= w) ?? 15, row = v.met || span(answers, 13) + 12 + span(todo(0), 13) <= w * 0.97;
      const fixed = headH + 8 + sans(13) + serif(t) + 24 + (row ? sans(13) : 2 * sans(13) + 2) + 17 + 2 * sans(13) + 4, z = sizeIn(w, Math.min(48, (h - fixed) / (1.25 * fs)));
      return cards(history(h - fixed - serif(z) - 12 - 2 * pad), head(), gapOf(2), count(z), gapOf(8), soft(left), clock(t), Spacer(M.weight(1)), gapOf(10), bar(), gapOf(6),
        row ? caps : [soft(answers), gapOf(2), say(todo(w), 13, SemiBold, K.accent)], Spacer(M.weight(1)), gapOf(8), rule(), gapOf(8), line(states[0]), gapOf(4), line(states[1]));
    }
    const fixed = headH + 82 + 3 * sans(L), [z, t] = duo(h - fixed);
    return cards(history(h - fixed - rowHigh(z, t) - 12 - 2 * pad), head(), gapOf(6), values(z, t), Spacer(M.weight(1)), gapOf(14), bar(), gapOf(6), caps,
      Spacer(M.weight(1)), gapOf(12), rule(), gapOf(12), line(states[0]), gapOf(12), rule(), gapOf(12), line(states[1]));
  },
};
