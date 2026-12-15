import { useDashboard } from "../api/dashboard";
import { useActions } from "../components/Actions";
import { FollowUps } from "../components/dashboard/FollowUps";
import { Funnel } from "../components/dashboard/Funnel";
import { PipelineBar } from "../components/dashboard/PipelineBar";
import { RecentActivity } from "../components/dashboard/RecentActivity";
import { RevenueChart } from "../components/dashboard/RevenueChart";
import { Summary } from "../components/dashboard/Summary";
import s from "../components/dashboard/dashboard.module.css";
import { Button } from "../components/ui/Button";
import { LoadError, Loading } from "../components/ui/EmptyState";
import { formatLongDate } from "../lib/format";

export function Dashboard() {
  const { data, error, isLoading } = useDashboard();
  const actions = useActions();

  return (
    <>
      <header className={s.top}>
        <h1 className={s.date}>{formatLongDate(new Date())}</h1>
        <div className={s.actions}>
          <Button variant="quiet" onClick={() => actions.newDeal()}>
            New deal
          </Button>
          <Button onClick={() => actions.logActivity()}>Log activity</Button>
        </div>
      </header>
      {isLoading ? (
        <Loading />
      ) : error || !data ? (
        <LoadError error={error} />
      ) : (
        <>
          <Summary data={data} />
          <PipelineBar stages={data.pipeline} />
          <RevenueChart months={data.months} />
          <div className={s.three}>
            <Funnel steps={data.funnel} />
            <FollowUps followUps={data.follow_ups} />
            <RecentActivity items={data.recent} />
          </div>
        </>
      )}
    </>
  );
}
