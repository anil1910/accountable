import { useDeals } from "../api/queries";
import { StageSplitBar } from "../components/StageSplitBar";
import { QueryState } from "../components/States";
import { amount, plural } from "../lib/format";
import { boardTotals, openByStage } from "../lib/pipeline";
import { todayIso } from "../lib/status";
import { Board } from "./pipeline/Board";

export function Pipeline() {
  const deals = useDeals();
  if (!deals.data) return <QueryState error={deals.error} />;
  const list = deals.data;
  const totals = boardTotals(list);
  const month = todayIso().slice(0, 7);
  const wonThisMonth = list.filter((d) => d.stage === "Won" && d.close_date?.startsWith(month)).length;

  return (
    <main className="page">
      <div className="page-head">
        <div>
          <h1>Pipeline</h1>
          <div className="h1-sub">
            {plural(totals.count, "open deal", "open deals")}, {wonThisMonth} won this month.
          </div>
        </div>
      </div>
      <section className="panel summary" aria-label="Open pipeline">
        <div className="big-figure">
          <div className="k">Open value</div>
          <div className="v" data-testid="open-value">
            {amount(totals.value)}
            <small>USD</small>
          </div>
        </div>
        <div className="big-figure">
          <div className="k">Expected revenue</div>
          <div className="v" data-testid="expected-revenue">
            {amount(totals.expected)}
            <small>USD</small>
          </div>
        </div>
        <StageSplitBar stages={openByStage(list)} title="Open value by stage · USD" />
      </section>
      <Board deals={list} />
    </main>
  );
}
