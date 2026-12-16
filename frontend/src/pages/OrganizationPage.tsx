import { ExternalLink, Factory } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { useOrganization } from "../api/organizations";
import { ApiError, isRecordId } from "../api/client";
import { useActions } from "../components/Actions";
import { PageHeader } from "../components/layout/PageHeader";
import { LateBadge, StageBadge, StatusBadge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { EmptyState, LoadError, Loading } from "../components/ui/EmptyState";
import { Panel } from "../components/ui/Panel";
import { isLate, todayIso } from "../lib/dates";
import { formatDate, money, websiteHref } from "../lib/format";
import { MissingRecord } from "./NotFound";
import p from "./pages.module.css";

export function OrganizationPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const actions = useActions();
  const { data: org, error, isLoading } = useOrganization(id);
  const today = todayIso();

  if (isLoading) return <Loading />;
  if (!isRecordId(id) || (error instanceof ApiError && error.status === 404))
    return <MissingRecord what="organization" to="/organizations" label="Back to organizations" />;
  if (error || !org) return <LoadError error={error} />;

  const href = org.website && websiteHref(org.website);

  return (
    <>
      <PageHeader
        back={{ to: "/organizations", label: "Organizations" }}
        title={org.name}
        line={
          <div className={p.recordLine}>
            {org.industry && (
              <span>
                <Factory aria-hidden />
                {org.industry}
              </span>
            )}
            {href && (
              <a href={href} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden />
                {org.website.replace(/^https?:\/\//i, "")}
              </a>
            )}
          </div>
        }
        actions={
          <>
            <Button variant="quiet" onClick={() => actions.editOrganization(org)}>
              Edit
            </Button>
            <Button
              variant="quiet"
              onClick={() => actions.deleteOrganization(org, () => navigate("/organizations"))}
            >
              Delete
            </Button>
          </>
        }
      />
      <div className={p.figures}>
        <div className={p.figure}>
          <div className={p.figureLabel}>Contacts</div>
          <div className={p.figureValue}>{org.contact_count}</div>
        </div>
        <div className={p.figure}>
          <div className={p.figureLabel}>Open deals</div>
          <div className={p.figureValue}>{org.open_deal_count}</div>
        </div>
        <div className={p.figure}>
          <div className={p.figureLabel}>Open value</div>
          <div className={p.figureValue}>{money(org.open_value)}</div>
        </div>
      </div>
      {org.notes && (
        <Panel title="Notes">
          <p className={p.notes}>{org.notes}</p>
        </Panel>
      )}
      <div className={p.two} style={{ marginTop: org.notes ? 20 : 0 }}>
        <Panel
          title="Contacts"
          actions={
            <Button
              size="small"
              variant="quiet"
              onClick={() => actions.newContact({ organization_id: org.id })}
            >
              New contact
            </Button>
          }
        >
          {org.contacts.length === 0 ? (
            <EmptyState small line="No contacts here yet." />
          ) : (
            <ul className={p.list}>
              {org.contacts.map((c) => (
                <li key={c.id} className={p.listItem}>
                  <div>
                    <Link to={`/contacts/${c.id}`} className={p.itemName}>
                      {c.name}
                    </Link>
                    <div className={p.itemSub}>{c.job_title}</div>
                  </div>
                  <StatusBadge status={c.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel
          title="Deals"
          actions={
            <Button
              size="small"
              variant="quiet"
              onClick={() => actions.newDeal({ organization_id: org.id })}
            >
              New deal
            </Button>
          }
        >
          {org.deals.length === 0 ? (
            <EmptyState small line="No deals here yet." />
          ) : (
            <ul className={p.list}>
              {org.deals.map((d) => {
                const late = isLate(d, today);
                return (
                  <li key={d.id} className={p.listItem}>
                    <div>
                      <Link to={`/deals/${d.id}`} className={p.itemName}>
                        {d.name}
                      </Link>
                      <div className={`${p.itemSub} ${p.mono}`}>
                        <span className={late ? p.lateDate : undefined}>
                          {formatDate(d.close_date)}
                        </span>
                      </div>
                    </div>
                    <div className={p.itemRight}>
                      {late && <LateBadge />}
                      <span className={p.mono}>{money(d.value)}</span>
                      <StageBadge stage={d.stage} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
