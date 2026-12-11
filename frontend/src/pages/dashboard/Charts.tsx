import { format, parseISO } from "date-fns";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { stageColors } from "../../components/Tags";
import { money, moneyShort, percent, plural } from "../../lib/format";
import { niceTicks } from "../../lib/ticks";
import type { Dashboard } from "../../types";
import { ChartPanel, TipBox } from "./ChartPanel";

const INK_3 = "rgba(7, 59, 76, 0.46)";
const GRID = "#e9eef0";
const TICK = { fill: INK_3, fontSize: 11, fontFamily: "JetBrains Mono, monospace" };
const SIZE = { width: 600, height: 200 };

type Month = Dashboard["monthly"][number];

const monthName = (m: string) => format(parseISO(`${m}-01`), "MMM");
const monthLong = (m: string) => format(parseISO(`${m}-01`), "MMMM yyyy");

/** Revenue won each month. This month is still running, so its line is dashed. */
export function RevenueChart({ monthly }: { monthly: Month[] }) {
  const last = monthly.length - 1;
  const data = monthly.map((m, i) => ({
    ...m,
    label: monthName(m.month),
    done: i < last ? m.revenue_won : null,
    toDate: i >= last - 1 ? m.revenue_won : null,
  }));
  const total = monthly.reduce((sum, m) => sum + m.revenue_won, 0);
  const best = data.slice(0, last).reduce((a, b) => (b.revenue_won > a.revenue_won ? b : a), data[0]);
  const ticks = niceTicks(Math.max(...monthly.map((m) => m.revenue_won)));

  return (
    <ChartPanel
      title="Revenue won by month"
      sub={`${money(total)} won in the last 12 months · ${format(parseISO(`${monthly[last].month}-01`), "MMMM")} to date`}
      table={{
        head: ["Month", "Revenue won (USD)"],
        rows: monthly.map((m) => [monthLong(m.month), money(m.revenue_won)]),
      }}
      chart={
        <div className="chart" data-testid="revenue-chart">
          <ResponsiveContainer width="100%" height={210} initialDimension={SIZE}>
            <LineChart data={data} margin={{ top: 24, right: 24, bottom: 0, left: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} />
              <YAxis
                tick={TICK}
                tickLine={false}
                axisLine={false}
                width={56}
                ticks={ticks}
                domain={[0, ticks[ticks.length - 1]]}
                tickFormatter={(v: number) => moneyShort(v)}
              />
              <Tooltip
                cursor={{ stroke: INK_3, strokeDasharray: "3 3" }}
                content={({ active, payload }) => {
                  const m = active && payload?.[0]?.payload;
                  return m ? (
                    <TipBox
                      title={monthLong(m.month)}
                      lines={[money(m.revenue_won), plural(m.deals_won, "deal won", "deals won")]}
                    />
                  ) : null;
                }}
              />
              <Line
                dataKey="done"
                stroke="var(--cerulean)"
                strokeWidth={2}
                dot={{ r: 4, fill: "var(--cerulean)", stroke: "#fff", strokeWidth: 2 }}
                activeDot={{ r: 6 }}
                connectNulls={false}
                isAnimationActive={false}
              />
              <Line
                dataKey="toDate"
                stroke="var(--cerulean)"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={(props) =>
                  props.index === last ? (
                    <circle
                      key="to-date"
                      cx={props.cx}
                      cy={props.cy}
                      r={4.5}
                      fill="#fff"
                      stroke="var(--cerulean)"
                      strokeWidth={2}
                    />
                  ) : (
                    <g key={`none-${props.index}`} />
                  )
                }
                activeDot={false}
                isAnimationActive={false}
              />
              {best && best.revenue_won > 0 && (
                <ReferenceDot
                  x={best.label}
                  y={best.revenue_won}
                  r={0}
                  label={{
                    value: `Best month · ${money(best.revenue_won)}`,
                    position: "top",
                    offset: 12,
                    fill: "var(--midnight)",
                    fontSize: 11,
                    fontFamily: "JetBrains Mono, monospace",
                  }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      }
    />
  );
}

/** Deals won each month. The best month and this month carry their count. */
export function WonChart({ monthly }: { monthly: Month[] }) {
  const last = monthly.length - 1;
  const most = Math.max(...monthly.map((m) => m.deals_won));
  const data = monthly.map((m, i) => ({
    ...m,
    label: monthName(m.month).charAt(0),
    shown: i === last || (m.deals_won === most && most > 0) ? m.deals_won : null,
  }));
  const total = monthly.reduce((sum, m) => sum + m.deals_won, 0);

  return (
    <ChartPanel
      title="Deals won by month"
      sub={`${plural(total, "deal", "deals")} in 12 months`}
      table={{
        head: ["Month", "Deals won"],
        rows: monthly.map((m) => [monthLong(m.month), m.deals_won]),
      }}
      chart={
        <div className="chart" data-testid="won-chart">
          <ResponsiveContainer width="100%" height={240} initialDimension={SIZE}>
            <BarChart data={data} margin={{ top: 20, right: 4, bottom: 0, left: 0 }} barCategoryGap="22%">
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={false} />
              <YAxis tick={TICK} tickLine={false} axisLine={false} width={28} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: "rgba(7, 59, 76, 0.04)" }}
                content={({ active, payload }) => {
                  const m = active && payload?.[0]?.payload;
                  return m ? (
                    <TipBox
                      title={monthLong(m.month)}
                      lines={[plural(m.deals_won, "deal won", "deals won"), money(m.revenue_won)]}
                    />
                  ) : null;
                }}
              />
              <Bar dataKey="deals_won" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                {data.map((m, i) => (
                  // This month is still running, so its bar is lighter.
                  <Cell key={m.month} fill={i === last ? "rgba(6, 214, 160, 0.4)" : "var(--sea-green)"} />
                ))}
                <LabelList
                  dataKey="shown"
                  position="top"
                  style={{ fill: "var(--midnight)", fontSize: 11, fontFamily: "JetBrains Mono, monospace" }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      }
    />
  );
}

/**
 * Value that reached each stage, one column per stage, with the share kept
 * from one stage to the next. Each column carries its stage name and value,
 * so the colors are never the only way to tell them apart.
 */
export function Funnel({ funnel }: { funnel: Dashboard["funnel"] }) {
  const kept = funnel.map((s, i) => (i === 0 || funnel[i - 1].value === 0 ? null : (s.value / funnel[i - 1].value) * 100));
  return (
    <ChartPanel
      title="Sales funnel"
      sub="Value that reached each stage · USD"
      table={{
        head: ["Stage", "Value (USD)", "Deals", "Kept"],
        rows: funnel.map((s, i) => [s.stage, money(s.value), s.count, kept[i] === null ? "" : percent(kept[i]!)]),
      }}
      chart={
        <div className="chart" data-testid="funnel-chart">
          <ResponsiveContainer width="100%" height={220} initialDimension={SIZE}>
            <BarChart data={funnel} margin={{ top: 22, right: 4, bottom: 0, left: 4 }} barCategoryGap="12%">
              <XAxis
                dataKey="stage"
                tick={{ ...TICK, fill: "var(--midnight)", fontFamily: "Instrument Sans, sans-serif", fontSize: 12 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis hide />
              <Tooltip
                cursor={{ fill: "rgba(7, 59, 76, 0.04)" }}
                content={({ active, payload }) => {
                  const s = active && payload?.[0]?.payload;
                  return s ? (
                    <TipBox title={s.stage} lines={[money(s.value), plural(s.count, "deal reached it", "deals reached it")]} />
                  ) : null;
                }}
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                {funnel.map((s) => (
                  <Cell key={s.stage} fill={stageColors(s.stage).background} />
                ))}
                <LabelList
                  dataKey="value"
                  position="top"
                  formatter={(v) => moneyShort(Number(v))}
                  style={{ fill: "var(--midnight)", fontSize: 11, fontWeight: 600, fontFamily: "JetBrains Mono, monospace" }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="kept" aria-label="Share kept from the stage before">
            {kept.map((k, i) => (
              <span key={funnel[i].stage}>{k === null ? "" : `${percent(k)} kept`}</span>
            ))}
          </div>
        </div>
      }
    />
  );
}
