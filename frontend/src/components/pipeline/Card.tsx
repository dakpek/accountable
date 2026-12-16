import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useNavigate } from "react-router";
import { isLate } from "../../lib/dates";
import { formatDate, initials, money, percent } from "../../lib/format";
import { STAGE_STYLE } from "../../lib/stages";
import type { Deal } from "../../lib/types";
import { LateBadge } from "../ui/Badge";
import s from "./pipeline.module.css";

export function CardBody({
  deal,
  today,
  dragging,
}: {
  deal: Deal;
  today: string;
  dragging?: boolean;
}) {
  const late = isLate(deal, today);
  const color = STAGE_STYLE[deal.stage].color;
  return (
    <div className={`${s.card} ${late ? s.cardLate : ""} ${dragging ? s.dragging : ""}`}>
      <div className={s.cardName}>{deal.name}</div>
      <div className={s.cardOrg}>{deal.organization_name}</div>
      <div className={s.cardRow}>
        <span className={s.cardValue}>{money(deal.value)}</span>
        <span className={s.cardProb}>{percent(deal.probability)}</span>
      </div>
      <div className={s.prob} aria-hidden>
        <span style={{ width: `${deal.probability}%`, background: color }} />
      </div>
      <div className={s.cardFoot}>
        <span>{formatDate(deal.close_date)}</span>
        {late ? (
          <LateBadge />
        ) : (
          <span className={s.who} title={deal.contact_name ?? undefined}>
            {initials(deal.contact_name)}
          </span>
        )}
      </div>
      {deal.stage === "lost" && deal.lost_reason && (
        <div className={s.reason}>{deal.lost_reason}</div>
      )}
    </div>
  );
}

/** A card that can be dragged with the mouse or the keyboard (R33, R36). */
export function SortableCard({ deal, today }: { deal: Deal; today: string }) {
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
  });
  const style = { transform: CSS.Translate.toString(transform), transition };

  if (isDragging) {
    // Where the card will land: a short Sea Green line.
    return (
      <div ref={setNodeRef} style={style} className={s.slot} data-testid="drop-line" aria-hidden />
    );
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      aria-roledescription="Draggable deal"
      aria-label={`${deal.name}, ${deal.organization_name}, ${money(deal.value)}`}
      data-testid="deal-card"
      data-deal-id={deal.id}
      onClick={() => navigate(`/deals/${deal.id}`)}
      onKeyDown={(e) => {
        if (e.key === "Enter") navigate(`/deals/${deal.id}`);
        listeners?.onKeyDown?.(e);
      }}
    >
      <CardBody deal={deal} today={today} />
    </div>
  );
}
