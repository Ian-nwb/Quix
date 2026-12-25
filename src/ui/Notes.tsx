import { useMemo, useState } from 'react';
import type { Board, Chip } from '../content/index.ts';
import { useSave } from '../state/save.ts';
import { CODES } from '../engines/gate.ts';
import { Led } from './bits.tsx';

const TABLES: { title: string; rows: [string, string][] }[] = [
  { title: 'How the work grows', rows: [['O(1)', 'Hash table lookup, first of a list by place'], ['O(log n)', 'Binary search, tree, index'], ['O(n)', 'Look at each one once'], ['O(n log n)', 'Good sorting'], ['O(n²)', 'Each with each, loop in a loop'], ['O(2ⁿ)', 'Every combination']] },
  { title: 'How long things take', rows: [['Processor cache', '1 ns'], ['Memory', '100 ns'], ['Read from an SSD', '20 to 100 µs'], ['Same data center and back', '0.5 ms'], ['Simple query with an index', '1 ms'], ['Another continent and back', '150 ms'], ['bcrypt, on purpose', '100 to 300 ms']] },
  { title: 'HTTP status codes', rows: Object.entries(CODES).map(([a, b]) => [a, b]) },
  { title: 'How long is that down?', rows: [['99%', '3.65 days a year'], ['99.9%', '8.8 hours a year'], ['99.99%', '53 minutes a year'], ['99.999%', '5 minutes a year']] },
  { title: 'The order in which SQL works', rows: [['1', 'FROM and JOIN'], ['2', 'WHERE'], ['3', 'GROUP BY'], ['4', 'HAVING'], ['5', 'SELECT'], ['6', 'ORDER BY'], ['7', 'LIMIT']] },
];
export function Notes({ boards, onOpen }: { boards: Board[]; onOpen: (c: Chip) => void }) {
  const save = useSave();
  const [q, setQ] = useState('');
  const hit = useMemo(() => {
    const w = q.trim().toLowerCase();
    return (c: Chip) => !w || [c.title, c.sub, ...c.facts, ...(c.specs ?? []).flat()].join(' ').toLowerCase().includes(w);
  }, [q]);
  return (
    <>
      <div>
        <h1 className="big">Notes</h1>
        <p className="muted">Every chip has a datasheet with what is worth remembering.</p>
      </div>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, for example index or 409" aria-label="Search the notes" />
      {boards.map((b) => {
        const list = b.chips.filter(hit);
        return list.length ? (
          <div key={b.id} className="paper" style={{ padding: '14px 8px 8px' }}>
            <h2 style={{ padding: '0 8px 6px', fontSize: 19 }}>{b.title}</h2>
            {list.map((c) => (
              <button key={c.id} className="pickrow row" onClick={() => onOpen(c)}>
                <Led on={save.chips[c.id] ? 'ok' : ''} />
                <span className="grow">{c.title}</span>
              </button>
            ))}
          </div>
        ) : null;
      })}
      {TABLES.filter((t) => !q.trim() || JSON.stringify(t).toLowerCase().includes(q.trim().toLowerCase())).map((t) => (
        <div key={t.title} className="paper">
          <h2 style={{ fontSize: 19, marginBottom: 6 }}>{t.title}</h2>
          <table className="plain-table">
            <tbody>
              {t.rows.map(([a, x]) => (
                <tr key={a}>
                  <td>{a}</td>
                  <td>{x}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
}
