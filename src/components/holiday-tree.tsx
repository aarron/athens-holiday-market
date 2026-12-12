/**
 * A festive tree with presents, drawn in the market's palette, for the survey
 * thank-you. On reveal the tree springs up, presents drop in, and the star
 * spins on with a sparkle burst; then lights twinkle and snow falls. Looping
 * motion pauses with the footer motion toggle; reduced-motion users get the
 * finished scene. Decorative only.
 */

const ORNAMENTS: { x: number; y: number; r: number; c: string }[] = [
  { x: 146, y: 96, r: 5.5, c: "var(--color-fuchsia)" },
  { x: 174, y: 82, r: 5, c: "var(--color-sky)" },
  { x: 126, y: 142, r: 6.5, c: "var(--color-poppy)" },
  { x: 167, y: 126, r: 6, c: "var(--color-tangerine)" },
  { x: 198, y: 147, r: 6, c: "var(--color-sky)" },
  { x: 151, y: 154, r: 5.5, c: "var(--color-berry)" },
  { x: 108, y: 196, r: 7, c: "var(--color-teal)" },
  { x: 143, y: 182, r: 6.5, c: "var(--color-fuchsia)" },
  { x: 181, y: 197, r: 7, c: "var(--color-tangerine)" },
  { x: 213, y: 186, r: 6.5, c: "var(--color-poppy)" },
];

const LIGHTS: [number, number][] = [
  [158, 64], [136, 84], [186, 98], [116, 124], [182, 112], [210, 134],
  [98, 172], [130, 166], [196, 170], [228, 196], [162, 172], [124, 204],
];

const SPARKLES: { x: number; y: number; s: number; c: string; d: number }[] = [
  { x: 64, y: 70, s: 7, c: "var(--color-tangerine)", d: 0.4 },
  { x: 258, y: 54, s: 9, c: "var(--color-sky)", d: 1.3 },
  { x: 250, y: 132, s: 6, c: "var(--color-fuchsia)", d: 2.1 },
  { x: 72, y: 150, s: 6, c: "var(--color-chartreuse)", d: 0.9 },
  { x: 40, y: 112, s: 4, c: "var(--color-sky)", d: 1.7 },
  { x: 284, y: 98, s: 4, c: "var(--color-tangerine)", d: 0.2 },
];

// Star burst: little rays that fly out once when the star lands.
const BURST = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2;
  const c = ["var(--color-tangerine)", "var(--color-fuchsia)", "var(--color-sky)", "var(--color-chartreuse)", "var(--color-poppy)"][i % 5];
  return { dx: Math.cos(a) * 34, dy: Math.sin(a) * 34, c };
});

// Snowflakes: x position, size, fall duration and start offset (negative = mid-fall).
const SNOW: [number, number, number, number][] = [
  [22, 2.2, 9, -1], [48, 1.6, 7, -5], [70, 2.6, 11, -8], [96, 1.8, 8, -3],
  [124, 2.2, 10, -6], [150, 1.5, 7.5, -2], [178, 2.4, 9.5, -7], [204, 1.7, 8, -4],
  [228, 2.3, 10.5, -9], [252, 1.6, 7, -1.5], [276, 2.5, 9, -5.5], [300, 1.8, 8.5, -3.5],
  [-6, 1.9, 9.5, -2.5], [322, 2.1, 8, -6.5],
];

// Menorah: eight candles plus the raised shammash in the middle.
const MX = 294; // center
const ARM_Y = 212;
const CANDLES = [-4, -3, -2, -1, 1, 2, 3, 4].map((k) => ({ x: MX + k * 7.5, top: ARM_Y - 11, k }));
const SHAMMASH = { x: MX, top: ARM_Y - 23 };
const LIGHT_ORDER = [SHAMMASH, ...[...CANDLES].sort((a, b) => b.x - a.x)];

function Flame({ x, top, delay }: { x: number; top: number; delay: number }) {
  return (
    <g className="ahm-light" style={{ animationDelay: `${delay}s` }}>
      <circle cx={x} cy={top - 5} r={6} fill="#f5b82e" opacity={0.25} />
      <g className="ahm-flicker" style={{ animationDelay: `${(delay * 0.7) % 1.1}s` }}>
        <path d={`M${x} ${top - 10} Q${x + 3.4} ${top - 4} ${x} ${top - 0.5} Q${x - 3.4} ${top - 4} ${x} ${top - 10}Z`} fill="var(--color-tangerine)" />
        <path d={`M${x} ${top - 6} Q${x + 1.6} ${top - 2.8} ${x} ${top - 1} Q${x - 1.6} ${top - 2.8} ${x} ${top - 6}Z`} fill="#fff4c2" />
      </g>
    </g>
  );
}

function Menorah() {
  const gold = "#e5a11c";
  return (
    <g className="ahm-drop" style={{ animationDelay: "1.1s" }}>
      <g transform={`translate(${MX} 240) scale(1.3) translate(${-MX} -240)`}>
      {/* branches curve down into the stem */}
      {[1, 2, 3, 4].map((k) => (
        <path
          key={k}
          d={`M${MX - k * 7.5} ${ARM_Y} A${k * 7.5} ${k * 6.2} 0 0 0 ${MX + k * 7.5} ${ARM_Y}`}
          fill="none"
          stroke={gold}
          strokeWidth={2.6}
          strokeLinecap="round"
        />
      ))}
      <rect x={MX - 1.6} y={SHAMMASH.top + 12} width={3.2} height={238 - SHAMMASH.top - 12} fill={gold} />
      <path d={`M${MX - 14} 240 Q${MX} 230 ${MX + 14} 240 Z`} fill={gold} />
      {/* cups and candles, blue and white */}
      {[...CANDLES, { ...SHAMMASH, k: 0 }].map((c) => (
        <g key={c.k}>
          <rect x={c.x - 2} y={c.top} width={4} height={11} rx={1} fill={c.k % 2 ? "var(--color-sky)" : "#fff"} stroke="var(--color-sky-deep)" strokeWidth={0.8} />
          <rect x={c.x - 3.4} y={c.top + 10} width={6.8} height={2.6} rx={1} fill={gold} />
        </g>
      ))}
      {/* candles light one by one, shammash first */}
      {LIGHT_ORDER.map((c, i) => (
        <Flame key={i} x={c.x} top={c.top} delay={1.9 + i * 0.16} />
      ))}
      </g>
    </g>
  );
}

const sparkle = (x: number, y: number, s: number) =>
  `M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s}Z`;

function Gift({
  x, y, w, h, body, lid, ribbon, delay,
}: { x: number; y: number; w: number; h: number; body: string; lid: string; ribbon: string; delay: number }) {
  const cx = x + w / 2;
  return (
    <g className="ahm-drop" style={{ animationDelay: `${delay}s` }}>
      <rect x={x} y={y} width={w} height={h} rx={2} fill={body} />
      <rect x={x} y={y} width={w / 2} height={h} fill="#000" opacity={0.08} />
      <rect x={x - 3} y={y - 7} width={w + 6} height={9} rx={2} fill={lid} />
      {/* a dusting of snow on the lid */}
      <path d={`M${x - 3} ${y - 5} q${(w + 6) / 4} -4 ${(w + 6) / 2} 0 t${(w + 6) / 2} 0 v-2 h-${w + 6} z`} fill="#fff" opacity={0.9} />
      <rect x={cx - 3.5} y={y - 7} width={7} height={h + 7} fill={ribbon} />
      <ellipse cx={cx - 7} cy={y - 11} rx={7} ry={4.5} fill="none" stroke={ribbon} strokeWidth={3.5} transform={`rotate(-22 ${cx - 7} ${y - 11})`} />
      <ellipse cx={cx + 7} cy={y - 11} rx={7} ry={4.5} fill="none" stroke={ribbon} strokeWidth={3.5} transform={`rotate(22 ${cx + 7} ${y - 11})`} />
      <circle cx={cx} cy={y - 9} r={3.2} fill={ribbon} />
    </g>
  );
}

export function HolidayTree({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-20 0 360 256" className={`overflow-visible ${className}`} aria-hidden focusable="false">
      {/* falling snow, behind everything */}
      {SNOW.map(([x, r, dur, delay], i) => (
        <circle
          key={i}
          cx={x}
          cy={-6}
          r={r}
          fill="var(--color-sky)"
          opacity={0.45}
          className="ahm-snow"
          style={{ animationDuration: `${dur}s`, animationDelay: `${delay}s` }}
        />
      ))}

      {/* snowy ground */}
      <ellipse cx={180} cy={244} rx={156} ry={8} fill="var(--color-ink)" opacity={0.06} />
      <path
        d="M24 244 Q60 230 104 237 Q140 228 176 236 Q214 228 252 237 Q296 226 336 244 Z"
        fill="var(--color-sky-soft)"
        stroke="#cfe8f5"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />

      {/* sparkles */}
      {SPARKLES.map((p, i) => (
        <path key={i} d={sparkle(p.x, p.y, p.s)} fill={p.c} className="ahm-twinkle" style={{ animationDelay: `${p.d}s` }} />
      ))}

      <g className="ahm-tree-grow">
        {/* trunk */}
        <rect x={150} y={204} width={20} height={32} rx={3} fill="#6b3f22" />

        {/* tiers, back to front; right half shaded, snow on the branch tips */}
        {[
          {
            d: "M160 112 L80 204 Q160 224 240 204 Z",
            shade: "M160 112 L160 214 Q200 212 240 204 Z",
            snow: "M84 202 q10 -5 20 1 q12 -5 24 3 q16 -4 32 1 q16 -5 32 -1 q12 -6 24 -3 q10 -5 20 -1",
            fill: "var(--color-fern-deeper)",
          },
          {
            d: "M160 74 L100 152 Q160 168 220 152 Z",
            shade: "M160 74 L160 160 Q190 158 220 152 Z",
            snow: "M104 150 q10 -5 20 1 q12 -5 24 3 q12 -4 24 0 q12 -5 24 -2 q10 -5 20 -2",
            fill: "var(--color-fern-deep)",
          },
          {
            d: "M160 40 L118 106 Q160 118 202 106 Z",
            shade: "M160 40 L160 112 Q182 110 202 106 Z",
            snow: "M121 104 q9 -4 18 1 q10 -4 21 3 q11 -4 21 -1 q9 -5 18 -2",
            fill: "var(--color-fern)",
          },
        ].map((t, i) => (
          <g key={i}>
            <path d={t.d} fill={t.fill} />
            <path d={t.shade} fill="#000" opacity={0.14} />
            <path d={t.snow} fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" opacity={0.92} />
          </g>
        ))}

        {/* garlands of lights */}
        {["M128 94 Q160 106 194 88", "M106 140 Q158 164 212 132", "M88 190 Q156 216 230 178"].map((d, i) => (
          <path
            key={i}
            d={d}
            fill="none"
            stroke="var(--color-chartreuse)"
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray="0 9"
            className="ahm-twinkle"
            style={{ animationDelay: `${i * 0.6}s` }}
          />
        ))}

        {/* ornaments with a little shine */}
        {ORNAMENTS.map((o, i) => (
          <g key={i}>
            <circle cx={o.x} cy={o.y} r={o.r} fill={o.c} />
            <circle cx={o.x - o.r * 0.35} cy={o.y - o.r * 0.35} r={o.r * 0.3} fill="#fff" opacity={0.6} />
          </g>
        ))}

        {/* twinkle lights */}
        {LIGHTS.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={2.4} fill="#fff4c2" className="ahm-twinkle" style={{ animationDelay: `${(i * 0.37) % 2.4}s` }} />
        ))}
      </g>

      {/* star: spins on, bursts, then glows */}
      <g>
        {BURST.map((b, i) => (
          <circle
            key={i}
            cx={160}
            cy={33}
            r={2.6}
            fill={b.c}
            className="ahm-burst"
            style={{ ["--dx" as string]: `${b.dx}px`, ["--dy" as string]: `${b.dy}px` }}
          />
        ))}
        <circle cx={160} cy={33} r={20} fill="#f5b82e" className="ahm-glow" />
        <path
          className="ahm-star-in"
          d="M160 16 L164.6 27.6 L177 28.2 L167.4 36.1 L170.6 48.2 L160 41.4 L149.4 48.2 L152.6 36.1 L143 28.2 L155.4 27.6 Z"
          fill="#f5b82e"
          stroke="#e09a12"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      </g>

      {/* presents drop in one by one */}
      <Gift x={84} y={208} w={46} h={32} body="var(--color-fuchsia)" lid="var(--color-fuchsia-deep)" ribbon="var(--color-chartreuse)" delay={0.45} />
      <Gift x={186} y={214} w={38} h={26} body="var(--color-sky)" lid="var(--color-sky-deep)" ribbon="var(--color-poppy)" delay={0.6} />
      <Gift x={138} y={220} w={32} h={20} body="var(--color-tangerine)" lid="var(--color-tangerine-deep)" ribbon="var(--color-paper)" delay={0.75} />
      <Gift x={230} y={226} w={24} h={14} body="var(--color-poppy)" lid="var(--color-poppy-deep)" ribbon="var(--color-paper)" delay={0.9} />

      <Menorah />

      {/* candy cane leaning on the big present */}
      <g className="ahm-drop" style={{ animationDelay: "1.05s" }}>
        <path d="M70 240 L76 206 Q78 196 87 198 Q95 201 92 210" fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" />
        <path
          d="M70 240 L76 206 Q78 196 87 198 Q95 201 92 210"
          fill="none"
          stroke="var(--color-poppy)"
          strokeWidth={6}
          strokeLinecap="round"
          strokeDasharray="4 5"
        />
      </g>
    </svg>
  );
}
