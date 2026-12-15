import { useDeals } from "../api/deals";
import { useActions } from "../components/Actions";
import { PageHeader } from "../components/layout/PageHeader";
import { Board } from "../components/pipeline/Board";
import s from "../components/pipeline/pipeline.module.css";
import { Button } from "../components/ui/Button";
import { LoadError, Loading } from "../components/ui/EmptyState";
import { money, plural } from "../lib/format";
import { boardTotals } from "../lib/pipeline";

export function Pipeline() {
  const { data, error, isLoading } = useDeals();
  const actions = useActions();
  const totals = boardTotals(data ?? []);

  return (
    <>
      <PageHeader
        title="Pipeline"
        line={`${plural(totals.count, "open deal").replace(/^no/, "No")}. Drag a card to change its stage or its place.`}
        actions={
          <div className={s.chips}>
            <div className={s.chip}>
              Open value
              <b data-testid="open-value">{money(totals.value)}</b>
            </div>
            <div className={s.chip}>
              Expected revenue
              <b data-testid="expected-revenue">{money(totals.expected)}</b>
            </div>
            <Button onClick={() => actions.newDeal()}>New deal</Button>
          </div>
        }
      />
      {isLoading ? <Loading /> : error ? <LoadError error={error} /> : <Board deals={data ?? []} />}
    </>
  );
}
