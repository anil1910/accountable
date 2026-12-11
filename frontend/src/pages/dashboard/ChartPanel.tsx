import { useState, type ReactNode } from "react";

/**
 * A dashboard chart with its title, and a switch to see the same figures as a
 * table. The table is there for anyone who can't tell the colors apart.
 */
export function ChartPanel({
  title,
  sub,
  chart,
  table,
}: {
  title: string;
  sub: ReactNode;
  chart: ReactNode;
  table: { head: string[]; rows: (string | number)[][] };
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className="panel chart-panel" aria-label={title}>
      <div className="panel-head">
        <h2>{title}</h2>
        <span className="actions">
          <span className="sub">{sub}</span>
          <button
            type="button"
            className="link-btn"
            aria-pressed={asTable}
            onClick={() => setAsTable(!asTable)}
          >
            {asTable ? "Chart" : "Table"}
          </button>
        </span>
      </div>
      {asTable ? (
        <table className="data-table chart-table">
          <thead>
            <tr>
              {table.head.map((h, i) => (
                <th key={h} className={i > 0 ? "num" : undefined}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((cells) => (
              <tr key={String(cells[0])}>
                {cells.map((cell, i) => (
                  <td key={i} className={i > 0 ? "num mono" : undefined}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        chart
      )}
    </section>
  );
}

/** The box a hover tooltip shows. */
export function TipBox({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="chart-tip">
      <b>{title}</b>
      {lines.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  );
}
