import type { Cell, Scene as SceneT } from '../labs/lab.ts';

const cls = (t?: string) => (t ? `t-${t}` : '');

/** Draws whatever a lab wants to show. Everything with a name can be tapped. */
export function Scene({ scene, onTap, wrong }: { scene: SceneT; onTap?: (id: string) => void; wrong?: string | null }) {
  const at = new Map(scene.nodes?.map((n) => [n.id, n]));
  const h = scene.h ?? 60;
  const cell = (c: Cell, i: number) => {
    const inner = (
      <>
        {c.text || ' '}
        {c.sub && <small>{c.sub}</small>}
      </>
    );
    return c.id && onTap ? (
      <button key={i} className={`cell ${cls(c.tone)} ${wrong === c.id ? 'wrong' : ''}`} onClick={() => onTap(c.id!)} data-id={c.id}>
        {inner}
      </button>
    ) : (
      <div key={i} className={`cell ${cls(c.tone)}`}>
        {inner}
      </div>
    );
  };
  // Boxes are as wide as their words.
  const wide = (t: string, sub?: string) => Math.max(11, t.length * 2.55 + 5, (sub?.length ?? 0) * 1.95 + 5);
  return (
    <div className="stack">
      {scene.facts && (
        <div className="facts">
          {scene.facts.map(([a, b]) => (
            <div key={a}>
              <span>{a}</span>
              <b>{b}</b>
            </div>
          ))}
        </div>
      )}
      {scene.nodes && (
        <svg className="graph" viewBox={`-3 0 106 ${h}`} role="group">
          <defs>
            <marker id="tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill="#dfe8ff" />
            </marker>
          </defs>
          {scene.edges?.map((e, i) => {
            const a = at.get(e.a);
            const b = at.get(e.b);
            if (!a || !b) return null;
            // An arrow ends at the edge of the thing that it points to.
            const [dx, dy] = [b.x - a.x, b.y - a.y];
            const len = Math.hypot(dx, dy) || 1;
            const cut = b.shape === 'box' ? Math.min((wide(b.text, b.sub) / 2 + 1) / Math.max(Math.abs(dx / len), 0.001), (b.sub ? 7 : 5.6) / Math.max(Math.abs(dy / len), 0.001)) : 6.4;
            const k = e.arrow ? Math.max(0, len - cut) / len : 1;
            const [mx, my] = [a.x + dx * 0.5, a.y + dy * 0.5];
            return (
              <g key={i}>
                <line className={`edge ${e.tone ? `e-${e.tone}` : ''}`} x1={a.x} y1={a.y} x2={a.x + dx * k} y2={a.y + dy * k} markerEnd={e.arrow ? 'url(#tip)' : undefined} />
                {e.text && (
                  <g>
                    <circle cx={mx} cy={my} r={3.4} fill="var(--mask)" />
                    <text x={mx} y={my + 1.4} fontSize={4}>
                      {e.text}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
          {scene.nodes.map((n) => {
            const w = wide(n.text, n.sub);
            const tap = onTap && {
              className: `tap ${n.tone ? `n-${n.tone}` : ''}`,
              role: 'button',
              tabIndex: 0,
              'aria-label': n.sub ? `${n.text}, ${n.sub}` : n.text || 'free place',
              onClick: () => onTap(n.id),
              onKeyDown: (e: React.KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onTap(n.id)),
              'data-id': n.id,
            };
            const x = n.shape === 'box' ? Math.max(w / 2 - 2, Math.min(102 - w / 2, n.x)) : n.x;
            return (
              <g key={n.id} {...(tap ?? { className: n.tone ? `n-${n.tone}` : '' })} style={wrong === n.id ? { animation: 'shake .35s' } : undefined}>
                {/* A finger is bigger than a dot. */}
                <circle cx={x} cy={n.y} r={8.5} fill="transparent" />
                {n.shape === 'box' ? (
                  <rect className="shape" x={x - w / 2} y={n.y - (n.sub ? 6.2 : 4.8)} width={w} height={n.sub ? 12.4 : 9.6} rx={1.4} />
                ) : (
                  <circle className="shape" cx={x} cy={n.y} r={5.6} />
                )}
                <text x={x} y={n.y + (n.sub && n.shape === 'box' ? -0.2 : 1.5)} fontSize={4.2}>
                  {n.text}
                </text>
                {n.sub && (
                  <text x={x} y={n.shape === 'box' ? n.y + 4.2 : n.y + 9.6} fontSize={3.2} style={n.shape === 'box' ? undefined : { fill: 'var(--silk-2)' }}>
                    {n.sub}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {scene.rows?.map((r, i) => (
        <div key={i}>
          {r.label && <div className="small muted">{r.label}</div>}
          <div className={`cells ${r.tight ? 'tight' : ''}`}>{r.cells.map(cell)}</div>
        </div>
      ))}
    </div>
  );
}
