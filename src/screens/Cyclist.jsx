import { LIVES } from "./galgespillLogic.js";

// The cyclist of Galgespill (Peter's choice, decision 11): a friendly rider who runs out of energy, one step per
// wrong letter. Stage 0 = full of energy, stage LIVES (7) = out of energy and resting by the parked bike.
// Colours are design tokens only: frame and legs --text, jersey and helmet --color-info, energy --fb-correct
// (--fb-wrong when two steps are left). Reusable by other games (Tour-spurt) as it only needs a stage.

// Where the shoulder and the head are at each riding stage: the rider gets lower and lower on the bike.
const POSES = [
  { s: [124, 41], h: [131, 33], wind: 3, sweat: 0, tilt: 0 },
  { s: [124, 41], h: [131, 33], wind: 2, sweat: 0, tilt: 0 },
  { s: [123, 43], h: [129, 36], wind: 1, sweat: 0, tilt: 0 },
  { s: [122, 45], h: [127, 39], wind: 0, sweat: 1, tilt: 0 },
  { s: [120, 48], h: [124, 43], wind: 0, sweat: 2, tilt: 0 },
  { s: [118, 51], h: [121, 47], wind: 0, sweat: 2, tilt: -2 },
  { s: [116, 54], h: [117, 51], wind: 0, sweat: 3, tilt: -4 },
];

const HIP = [104, 60];
const HAND = [153, 65];
const GROUND = 110;

const stroke = (color, width, extra = {}) => ({ stroke: color, strokeWidth: width, strokeLinecap: "round", strokeLinejoin: "round", fill: "none", ...extra });
const BIKE = "var(--text)";
const JERSEY = "var(--color-info)";
const MUTED = "var(--text-muted)";

function Bike() {
  return (
    <g data-part="bike">
      <circle cx="84" cy="92" r="18" style={stroke(BIKE, 3)} />
      <circle cx="156" cy="92" r="18" style={stroke(BIKE, 3)} />
      <path d="M84 92L116 94M84 92L106 66M116 94L106 66L144 66M116 94L148 76M144 66L148 76L156 92M144 66L152 64L156 70" style={stroke(BIKE, 3)} />
      <path d="M99 62H113" style={stroke(BIKE, 5)} />
      <path d="M116 94L121 104M116 94L112 84" style={stroke(BIKE, 3)} />
    </g>
  );
}

function Drop({ x, y }) {
  return <path transform={`translate(${x} ${y})`} d="M0 -6C4 -1 5 3 0 4C-5 3 -4 -1 0 -6Z" style={{ fill: JERSEY }} />;
}

function Riding({ pose }) {
  const [sx, sy] = pose.s;
  const [hx, hy] = pose.h;
  return (
    <g data-part="rider" transform={pose.tilt ? `rotate(${pose.tilt} 120 ${GROUND})` : undefined}>
      <Bike />
      {/* far leg, lighter */}
      <path d={`M${HIP[0]} ${HIP[1]}L116 72L112 86`} style={stroke(BIKE, 4, { opacity: 0.55 })} />
      {/* near leg */}
      <path d={`M${HIP[0]} ${HIP[1]}L121 76L117 102`} style={stroke(BIKE, 5)} />
      {/* back and arm */}
      <path d={`M${HIP[0]} ${HIP[1]}L${sx} ${sy}`} style={stroke(JERSEY, 8)} />
      <path d={`M${sx} ${sy}L${HAND[0]} ${HAND[1]}`} style={stroke(JERSEY, 4.5)} />
      {/* head with helmet */}
      <circle cx={hx} cy={hy} r="7" style={{ fill: "var(--surface-solid)", stroke: BIKE, strokeWidth: 2.5 }} />
      <path d={`M${hx - 7} ${hy - 1}A7 7 0 0 1 ${hx + 6} ${hy - 4}`} style={stroke(JERSEY, 4.5)} />
      {Array.from({ length: pose.sweat }, (_, i) => <Drop key={i} x={hx + 12 + i * 5} y={hy - 12 + i * 8} />)}
    </g>
  );
}

// Out of energy: the bike is parked on its kickstand and the rider takes a rest on the ground. Nothing scary.
function Resting() {
  return (
    <g data-part="resting">
      <g transform="translate(-34 0)">
        <Bike />
        <path d="M116 94L110 110" style={stroke(BIKE, 3)} />
      </g>
      <path d="M188 106L212 90L222 108" style={stroke(BIKE, 5)} />
      <path d="M188 106L196 76" style={stroke(JERSEY, 9)} />
      <path d="M196 76L212 88" style={stroke(JERSEY, 5)} />
      <circle cx="199" cy="64" r="8" style={{ fill: "var(--surface-solid)", stroke: BIKE, strokeWidth: 2.5 }} />
      <path d="M191 63A8 8 0 0 1 207 60" style={stroke(JERSEY, 5)} />
    </g>
  );
}

function Wind({ count }) {
  const lengths = [38, 28, 18];
  return (
    <g data-part="wind">
      {Array.from({ length: count }, (_, i) => (
        <path key={i} d={`M${62 - lengths[i]} ${50 + i * 13}H62`} style={stroke(MUTED, 2.5)} />
      ))}
    </g>
  );
}

function Energy({ left }) {
  const segments = Array.from({ length: LIVES }, (_, i) => i < left);
  const color = left <= 2 ? "var(--fb-wrong)" : "var(--fb-correct)";
  return (
    <g data-part="energy">
      <rect x="8" y="6" width="96" height="20" rx="4" style={stroke(MUTED, 2)} />
      <rect x="104" y="12" width="4" height="8" rx="1" style={{ fill: MUTED }} />
      {segments.map((on, i) => (
        <rect key={i} className="gg-seg" data-on={on ? "true" : "false"} x={12 + i * 13} y="10" width="10" height="12" rx="2" style={{ fill: on ? color : "none" }} />
      ))}
    </g>
  );
}

// `bare` is the rider alone (no energy bar, wind or ground line), cropped to the bike: for small markers on a route
// strip (Tour-spurt). The caller sets the size with CSS and names it with `label`.
export default function Cyclist({ stage = 0, animate = true, label, bare = false, className = "gg-cyclist" }) {
  const step = Math.max(0, Math.min(LIVES, Math.round(stage)));
  const left = LIVES - step;
  const text = label ?? `Syklisten har ${left} av ${LIVES} krefter igjen`;
  if (bare) {
    return (
      <svg className={className} data-stage={step} data-bare="true" viewBox="62 24 116 90" role="img" aria-label={text} focusable="false">
        {step < LIVES ? <Riding pose={POSES[step]} /> : <Resting />}
      </svg>
    );
  }
  return (
    <svg className={className} data-stage={step} data-animate={animate ? "true" : "false"} viewBox="0 0 260 124" role="img" aria-label={text} focusable="false">
      <Energy left={left} />
      {step < LIVES && <Wind count={POSES[step].wind} />}
      <path d={`M20 ${GROUND}H240`} style={stroke(MUTED, 2)} />
      {step < LIVES ? <Riding pose={POSES[step]} /> : <Resting />}
    </svg>
  );
}
