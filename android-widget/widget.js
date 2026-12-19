// Språkappen on the Home screen: the streak, the time left today, and today's answers of the goal.
// The widget makes its own id and opens the app with it. From then on the app syncs its data
// under that id to its Worker, where the widget reads it. Nothing is typed.
const M = Modifier, P = ColorProvider, { Normal, SemiBold, Bold } = FontWeight, middle = Alignment.CenterVertically;
const APP = "https://peterhegg.github.io/fransk-app/", DATA = "https://fransk-proxy.peterhegg.workers.dev/widget/";
const MINUTES_PER_ANSWER = 0.25;   // the app counts 40 answers as about 10 minutes
const REFRESH = 30;
// The app's own colors: cream paper and red by day, French midnight and blue by night.
const K = { ground: P("#F4ECDC", "#091526"), ink: P("#1C1816", "#E8EDF5"), soft: P("#6B5E54", "#A5ACB7"), accent: P("#B8302A", "#5589EE"), track: P("#DED7C8", "#273140"), flame: P("#B8302A", "#E8B86D"), good: P("#2A4D3A", "#00C896"),
  band: P("#B8302A", "#2E6BE6"), onBand: P("#FFFFFF", "#FFFFFF"), done: P("#2A4D3A", "#00C896"), onDone: P("#FFFFFF", "#091526") };

// from start.js, as they are
const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-z .,:]/.test(c) ? 0.52 : c > '\u2E7F' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;
const hero = (K, value, room, m = M, most = 34) => say(value, heroSize(value, room, most), FontWeight.Bold, K.ink, m, { maxLines: 2 });
const line = (width = 2, dash, cap = StrokeCap.Round) => ({ style: Stroke({ width, cap, ...(dash ? { pathEffect: PathEffect.dashPathEffect(dash) } : {}) }) });
const GLYPHS = {
  flame: "M10.4 2.6C11 6 15.6 8 15.6 12.2C15.6 15.2 13.1 17.4 10 17.4C6.9 17.4 4.4 15.2 4.4 12.2C4.4 10.2 5.4 8.6 6.6 7.4C6.9 8.6 7.5 9.3 8.3 9.6C8.1 6.8 8.9 4.4 10.4 2.6Z",
};
const glyph = (name, s, color, filled = false, modifier = M) => Canvas(modifier.size(s), { viewport: [20, 20] }, d => { const path = Path(GLYPHS[name]); if (filled) d.drawPath({ path, color }); d.drawPath({ path, color, ...line(s / 13) }); });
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
  leftOut: { small: ["refresh"], tall: ["refresh"] },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  async load(ctx) {
    const s = ctx.state;
    if (!/^[a-f0-9]{24}$/.test(s.id ?? "")) s.id = Array.from({ length: 24 }, () => Math.floor(Math.random() * 16).toString(16)).join("");   // this widget's own id, made once and kept
    const r = await fetch(DATA + s.id);
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    if (j?.waiting) { s.d = null; s.at = ctx.now; return; }   // the app has not been opened from here yet, or not for 2 weeks
    if (typeof j?.streak !== "number") throw new Error("Not the app's data");
    s.d = { streak: Math.max(0, Math.round(j.streak)), last: j.lastDate ?? null, freeze: j.freezeWeek ?? null, date: j.date ?? null,
      answers: Math.max(0, Math.round(+j.todayAnswers || 0)), goal: Math.max(1, Math.round(+j.dailyGoal || 40)), session: j.sessionDone === true, log: typeof j.log === "string" ? j.log.slice(-120) : "" };
    s.at = ctx.now;
  },
  // The day turns with no load: the countdown starts again and today's answers are 0.
  timeline(ctx) { const out = []; for (let t = ctx.now, i = 0; i < 3; i++) out.push({ at: (t = dayEnd(t, ctx.timeZone) + 1000), state: {} }); return out; },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.size, s = ctx.state, E = edge(ctx), fs = ctx.fontScale, w = W - 2 * E, v = view(ctx);
    const flat = f === "wide" && H < 160, high = f === "tall" || f === "large", narrow = w < 170, today = dayOf(ctx.now, ctx.timeZone);
    const open = openUrl(s.id ? APP + "#widget=" + s.id : APP);   // the app links itself to this id when it is opened with it
    const refresh = f === "small" || W < 200 ? null : IconButton(M.size(20).requiredSize(32), { onClick: action("refresh") }, Icon("arrowClockwise", M.size(20), { tint: K.soft, contentDescription: "Oppdater" }));
    const old = v && s.at && ctx.now - s.at > 2 * REFRESH * 60000 && w >= 200 ? " · " + age(ctx.now - s.at) : "";
    const head = Row(M.fillMaxWidth().padding({ horizontal: E }), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(6) },
      glyph("flame", 20, K.flame, true), say("Streak" + old, 15, Normal, K.soft, M.weight(1)), refresh);
    // The level: a band from edge to edge that rises in 8 steps from its low start to the goal line, the top of its track.
    const tank = (zone, low, words) => { const rise = !v ? 0 : v.met ? 1 : Math.round(v.share * 8) / 8, m = M.align(Alignment.BottomCenter).fillMaxWidth().height(zone).background(K.track);
      return Box(words ? m : m.semantics({ contentDescription: v ? v.answers + " av " + v.goal + " svar" : "Ingen svar ennå" }), { contentAlignment: Alignment.BottomCenter },
        Box(M.fillMaxWidth().height(Math.min(zone, low + rise * (zone - low))).background(v && v.met ? K.done : K.band), { contentAlignment: Alignment.BottomStart }, words)); };
    // The body opens the app. It starts under the key, stays 8 inside the edge and ends over the track.
    const root = (zone, low, words, ...kids) => Surface({ color: K.ground, contentColor: K.ink }, Box(M.fillMaxSize(), tank(zone, low, words),
      Column(M.fillMaxSize().padding({ top: E }), head, Spacer(M.height(8)),
        Column(M.weight(1).fillMaxWidth().padding({ start: 8, end: 8, bottom: 8 }).clickable(open).padding({ start: E - 8, end: E - 8, bottom: zone }), kids))));
    const strip = (zone, ...kids) => Surface({ color: K.ground, contentColor: K.ink }, Box(M.fillMaxSize(), tank(zone, 10, null),
      Row(M.fillMaxWidth().padding({ start: E, end: E, top: E }), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) },
        Row(M.weight(1).heightIn({ min: 32 }).clickable(open), { verticalAlignment: middle, horizontalArrangement: Arrangement.spacedBy(8) }, glyph("flame", 20, K.flame, true), kids), refresh)));
    const room = kids => H - E - 28 - kids - 12;   // what is left under the head and the words
    // The last weeks, a row each from Monday, as many as the room holds. A day that is to come is empty.
    const history = (space, most = 12) => {
      const pitch = Math.min(w / 7, W >= 500 ? 999 : 40), rows = Math.min(most, Math.floor(space / pitch));
      if (rows < 1) return null;
      const log = s.d?.log ?? "", end = dayOf(s.d?.date, ctx.timeZone), first = today - (partsOf(today).weekday + 6) % 7 - (rows - 1) * 7;
      const data = Array.from({ length: rows * 7 }, (_, i) => { const day = first + i; return day > today ? 0 : day === today ? (v && v.share > 0 ? Math.max(0.25, v.share) : 0) : (+log[log.length - 1 - (end - day)] || 0) / 4; });
      return [say(rows > 1 ? "Siste " + rows + " uker" : "Denne uka", 13, Normal, K.soft), Spacer(M.height(6)), Dots(M.size(7 * pitch, rows * pitch), { data, columns: 7, gap: 0.3, color: K.accent, today: today - first })];
    };

    // The app has not been opened from here yet: say what the widget waits for.
    if (!v) {
      const words = ["Ikke koblet", narrow ? "Venter på appen" : "Kobles til når appen åpnes herfra"];
      if (flat) return strip(Math.max(10, H - E - 35 * fs - 8), say(words[0], 20, Bold, K.ink), say("Venter på appen", 13, Normal, K.soft, M.weight(1)));
      const free = room(90 * fs), zone = Math.max(10, Math.min(free, high ? 72 : 999));
      return root(zone, 12, null, hero(K, words[0], w, M, 28), Spacer(M.height(4)), say(words[1], narrow ? 13 : 15, Normal, K.soft, M, { maxLines: 2 }),
        high ? [Spacer(M.weight(1)), history(free - zone - 12 - 21 * fs)] : null);
    }

    // The hero: the streak with its noun, as large as the room lets it be.
    const count = (space, most) => { const text = v.days + (v.days === 1 ? " dag" : " dager"), wide = [...text].reduce((a, c) => a + (/\d/.test(c) ? 0.6 : 0.55), 0);
      return say(text, [48, 34, 28, 20].find(z => z <= most && wide * z <= space * 0.92) ?? 17, Bold, K.ink); };
    const time = (big, atEnd) => Column({ horizontalAlignment: atEnd ? Alignment.End : Alignment.Start, verticalArrangement: Arrangement.spacedBy(4) },
      v.met ? say("Mål nådd", big, SemiBold, K.good) : Chronometer({ base: v.end, countDown: true, fontSize: big, fontWeight: SemiBold, color: v.late ? K.accent : K.ink }),
      say(v.met ? "i dag" : "igjen i dag", big > 15 ? 15 : 13, Normal, K.soft));
    const onBand = v.met ? K.onDone : K.onBand;
    const progress = say(v.answers + " av " + v.goal + " svar", 13, SemiBold, onBand);
    const minutes = long => (v.met ? null : say("ca. " + v.minutes + " min" + (long ? " øving" : ""), 13, Normal, onBand));
    const states = [["Dagens økt", "Økt", v.session ? "Gjort" : "Gjenstår", v.session], ["Ukas fridag", "Fridag", v.freeUsed ? "Brukt" : "Ledig", !v.freeUsed]];
    const stateInk = good => (good ? K.good : K.ink);

    if (flat) return strip(Math.max(10, H - E - 37 * fs - 8), count(w - 124, 28), Spacer(M.weight(1)), time(15, true));

    if (f === "small") return root(Math.max(10, room(74 * fs + 8)), 12, null, count(w, 34), Spacer(M.height(4)), time(15, false));

    if (f === "wide") {
      const roomy = (H - E - 28) / fs >= 150, top = (roomy ? 39 : 33) * fs + 4, chips = 16 * fs + (roomy ? 8 : 6), low = 10 + 16 * fs + E - 6;
      const all = room(top + chips) >= low, zone = Math.max(10, room(top + (all ? chips : 0))), worded = zone >= low;
      return root(zone, worded ? low : 12, worded ? Row(M.fillMaxWidth().padding({ start: E, end: E, top: 10, bottom: E - 6 }), { horizontalArrangement: Arrangement.SpaceBetween }, progress, minutes(w >= 240)) : null,
        Row(M.fillMaxWidth(), { verticalAlignment: Alignment.Bottom, horizontalArrangement: Arrangement.SpaceBetween }, count(w - 96, roomy ? 34 : 28), time(roomy ? 17 : 15, true)),
        all ? [Spacer(M.height(roomy ? 8 : 6)), w >= 280
          ? Row({ horizontalArrangement: Arrangement.spacedBy(6) }, say(states[0][0], 13, Normal, K.soft), say(states[0][2], 13, SemiBold, stateInk(states[0][3])), Spacer(M.width(10)), say(states[1][0], 13, Normal, K.soft), say(states[1][2], 13, SemiBold, stateInk(states[1][3])))
          : say(states.map(x => x[1] + " " + x[2].toLowerCase()).join(" · "), 13, Normal, K.soft)] : null);
    }

    // Tall and large: the head, the 2 states as rows, the last weeks, and the level at the foot.
    const row = ([name, short, word, good]) => (narrow ? say(short + " " + word.toLowerCase(), 13, Normal, stateInk(good))
      : Row(M.fillMaxWidth(), { verticalAlignment: middle }, say(name, 15, Normal, K.ink, M.weight(1)), say(word, 15, SemiBold, good ? K.good : K.soft)));
    const rows = [row(states[0]), narrow ? Spacer(M.height(4)) : [Spacer(M.height(8)), HorizontalDivider({ thickness: 1, color: K.track }), Spacer(M.height(8))], row(states[1])];
    const rowsHigh = narrow ? 31 * fs + 4 : 36 * fs + 17;
    if (f === "tall") {
      const free = room(80 * fs + 22 + rowsHigh), low = 12 + 31 * fs + 4 + E - 6, zone = Math.max(10, Math.min(free, low + 56)), worded = zone >= low;
      return root(zone, worded ? low : 12, worded ? Column(M.fillMaxWidth().padding({ start: E, end: E, top: 12, bottom: E - 6 }), { verticalArrangement: Arrangement.spacedBy(4) }, progress, minutes(!narrow)) : null,
        count(w, 34), Spacer(M.height(6)), time(17, false), Spacer(M.height(12)), rows, Spacer(M.weight(1)), history(free - zone - 12 - 21 * fs));
    }
    const free = room(58 * fs + 14 + rowsHigh), low = 12 + 16 * fs + E - 6, zone = Math.max(10, Math.min(free, low + 64)), worded = zone >= low;
    return root(zone, worded ? low : 12, worded ? Row(M.fillMaxWidth().padding({ start: E, end: E, top: 12, bottom: E - 6 }), { horizontalArrangement: Arrangement.SpaceBetween }, progress, minutes(true)) : null,
      Row(M.fillMaxWidth(), { verticalAlignment: Alignment.Bottom, horizontalArrangement: Arrangement.SpaceBetween }, count(w - 96, 48), time(17, true)),
      Spacer(M.height(14)), rows, Spacer(M.weight(1)), history(free - zone - 12 - 21 * fs));
  },
};
