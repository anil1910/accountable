import { useDashboard } from "../api/queries";
import { QueryState } from "../components/States";
import { Funnel, RevenueChart, WonChart } from "./dashboard/Charts";
import { FollowUps } from "./dashboard/FollowUps";
import { HeaderPanel } from "./dashboard/HeaderPanel";
import { RecentActivity } from "./dashboard/RecentActivity";

export function Dashboard() {
  const dashboard = useDashboard();
  if (!dashboard.data) return <QueryState error={dashboard.error} />;
  const data = dashboard.data;

  return (
    <main className="page">
      <div className="dash">
        <div className="dash-left">
          <HeaderPanel data={data} />
          <RevenueChart monthly={data.monthly} />
          <div className="dash-bottom">
            <WonChart monthly={data.monthly} />
            <Funnel funnel={data.funnel} />
          </div>
        </div>
        <div className="dash-right">
          <FollowUps overdue={data.follow_ups.overdue} upcoming={data.follow_ups.upcoming} />
          <RecentActivity entries={data.recent_activity} />
        </div>
      </div>
    </main>
  );
}
