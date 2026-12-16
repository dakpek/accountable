import { Briefcase, Building2, Mail, Phone } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError, isRecordId } from "../api/client";
import { useContact } from "../api/contacts";
import { useActions } from "../components/Actions";
import { PageHeader } from "../components/layout/PageHeader";
import { Timeline } from "../components/Timeline";
import { LateBadge, StageBadge, StatusBadge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { EmptyState, LoadError, Loading } from "../components/ui/EmptyState";
import { Panel } from "../components/ui/Panel";
import { isLate, todayIso } from "../lib/dates";
import { formatDate, money } from "../lib/format";
import { MissingRecord } from "./NotFound";
import p from "./pages.module.css";

export function ContactPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const actions = useActions();
  const { data: contact, error, isLoading } = useContact(id);
  const today = todayIso();

  if (isLoading) return <Loading />;
  if (!isRecordId(id) || (error instanceof ApiError && error.status === 404))
    return <MissingRecord what="contact" to="/contacts" label="Back to contacts" />;
  if (error || !contact) return <LoadError error={error} />;

  return (
    <>
      <PageHeader
        back={{ to: "/contacts", label: "Contacts" }}
        title={
          <span className={p.recordTitle}>
            {contact.name} <StatusBadge status={contact.status} />
          </span>
        }
        line={
          <div className={p.recordLine}>
            {contact.job_title && (
              <span>
                <Briefcase aria-hidden />
                {contact.job_title}
              </span>
            )}
            {contact.organization ? (
              <Link to={`/organizations/${contact.organization.id}`}>
                <Building2 aria-hidden />
                {contact.organization.name}
              </Link>
            ) : (
              <span>
                <Building2 aria-hidden />
                No organization
              </span>
            )}
            {contact.email && (
              <a href={`mailto:${contact.email}`}>
                <Mail aria-hidden />
                {contact.email}
              </a>
            )}
            {contact.phone && (
              <span className={p.mono}>
                <Phone aria-hidden />
                {contact.phone}
              </span>
            )}
          </div>
        }
        actions={
          <>
            <Button variant="quiet" onClick={() => actions.editContact(contact)}>
              Edit
            </Button>
            <Button
              variant="quiet"
              onClick={() => actions.deleteContact(contact, () => navigate("/contacts"))}
            >
              Delete
            </Button>
            <Button onClick={() => actions.logActivity({ contact_id: contact.id })}>
              Log activity
            </Button>
          </>
        }
      />
      <div className={p.side}>
        <Panel title="Deals" sub="Where they're the main contact">
          {contact.deals.length === 0 ? (
            <EmptyState small line="No deals here yet." />
          ) : (
            <ul className={p.list}>
              {contact.deals.map((d) => {
                const late = isLate(d, today);
                return (
                  <li key={d.id} className={p.listItem}>
                    <div>
                      <Link to={`/deals/${d.id}`} className={p.itemName}>
                        {d.name}
                      </Link>
                      <div className={`${p.itemSub} ${p.mono}`}>
                        {money(d.value)} ·{" "}
                        <span className={late ? p.lateDate : undefined}>
                          {formatDate(d.close_date)}
                        </span>
                      </div>
                    </div>
                    <div className={p.itemRight}>
                      {late && <LateBadge />}
                      <StageBadge stage={d.stage} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <Panel
          title="Timeline"
          actions={
            <Button
              size="small"
              variant="quiet"
              onClick={() => actions.logActivity({ contact_id: contact.id })}
            >
              Log activity
            </Button>
          }
        >
          <Timeline activities={contact.timeline} context="contact" />
        </Panel>
      </div>
    </>
  );
}
