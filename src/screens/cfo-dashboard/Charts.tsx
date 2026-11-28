import type { ClientData } from "./data";

interface Props { c: ClientData; nf: (n: number, d?: number) => string; month: (i: number) => string; caption: string; alt: string }

/** Twelve-month revenue bars with the November budget as a dashed mark (inline SVG, no chart library). */
export function RevChart({ c, nf, month, caption, alt }: Props) {
  const W = 300, top = 20, base = 122, step = (W - 12) / 12, bw = 14;
  const maxV = Math.max(...c.rev12, c.bud.rev) * 1.06;
  const y = (v: number) => base - (v / maxV) * (base - top);
  const x = (i: number) => 6 + i * step + (step - bw) / 2;
  const peak = c.rev12.indexOf(Math.max(...c.rev12));
  return (
    <figure>
      <figcaption>{caption}</figcaption>
      <svg viewBox={`0 0 ${W} 140`} role="img" aria-label={alt}>
        <line className="ax" x1={4} x2={W - 4} y1={base} y2={base} />
        {c.rev12.map((v, i) => (
          <g key={i}>
            <rect className={`tc-bar${i === 11 ? " now" : ""}`} x={x(i).toFixed(1)} y={y(v).toFixed(1)} width={bw} height={(base - y(v)).toFixed(1)} rx={2} />
            {(i === 11 || i === peak) && <text className="tv" x={(x(i) + bw / 2).toFixed(1)} y={(y(v) - 4).toFixed(1)} textAnchor={i === 11 ? "end" : "middle"}>{nf(v / 1e6, 1)}</text>}
            {i % 2 === 1 && <text className="tm" x={(x(i) + bw / 2).toFixed(1)} y={base + 14} textAnchor="middle">{month(i)}</text>}
          </g>
        ))}
        <line className="bud" x1={(x(11) - 5).toFixed(1)} x2={(x(11) + bw + 3).toFixed(1)} y1={y(c.bud.rev).toFixed(1)} y2={y(c.bud.rev).toFixed(1)} />
      </svg>
    </figure>
  );
}

/** Twelve-month gross margin line. */
export function GmChart({ c, nf, month, caption, alt }: Props) {
  const W = 300, top = 22, base = 62, step = (W - 12) / 12;
  const lo = Math.min(...c.gm12) - 1, hi = Math.max(...c.gm12) + 1;
  const px = (i: number) => 6 + i * step + step / 2, py = (v: number) => base - ((v - lo) / (hi - lo)) * (base - top);
  const pts = c.gm12.map((v, i) => `${px(i).toFixed(1)},${py(v).toFixed(1)}`).join(" ");
  return (
    <figure>
      <figcaption>{caption}</figcaption>
      <svg viewBox={`0 0 ${W} 90`} role="img" aria-label={alt}>
        <line className="ax" x1={4} x2={W - 4} y1={base + 8} y2={base + 8} />
        <polyline className="tc-line" points={pts} />
        {c.gm12.map((v, i) => (
          <g key={i}>
            {(i === 11 || i === 0) && <>
              <circle className="tc-dot" cx={px(i).toFixed(1)} cy={py(v).toFixed(1)} r={3} />
              <text className="tv" x={px(i).toFixed(1)} y={(py(v) - 7).toFixed(1)} textAnchor={i === 11 ? "end" : "start"}>{nf(v, 1)}%</text>
            </>}
            {i % 2 === 1 && <text className="tm" x={px(i).toFixed(1)} y={base + 22} textAnchor="middle">{month(i)}</text>}
          </g>
        ))}
      </svg>
    </figure>
  );
}
