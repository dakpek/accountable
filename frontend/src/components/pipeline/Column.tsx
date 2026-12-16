import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { money } from "../../lib/format";
import { columnTotals } from "../../lib/pipeline";
import { STAGE_STYLE, isOpen } from "../../lib/stages";
import type { Deal, Stage } from "../../lib/types";
import { SortableCard } from "./Card";
import s from "./pipeline.module.css";

interface ColumnProps {
  stage: Stage;
  /** Cards in their order on screen, including one being dragged over. */
  deals: Deal[];
  /** The deals the column really holds, for its totals. */
  saved: Deal[];
  today: string;
  onAdd: (stage: Stage) => void;
}

export function Column({ stage, deals, saved, today, onAdd }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const style = STAGE_STYLE[stage];
  const totals = columnTotals(saved);
  const open = isOpen(stage);

  return (
    <section
      ref={setNodeRef}
      className={`${s.column} ${isOver ? s.columnOver : ""}`}
      aria-label={`${style.label} column`}
      data-stage={stage}
    >
      <header className={s.head} style={{ background: style.color, color: style.onColor }}>
        <div className={s.headName}>
          <span>{style.label}</span>
          <span data-testid="column-count">{totals.count}</span>
        </div>
        <div className={s.headValue} data-testid="column-value">
          {money(totals.value)}
        </div>
        <div className={s.headExpected} data-testid="column-expected">
          {open ? `Expected ${money(totals.expected)}` : "Closed"}
        </div>
      </header>
      <SortableContext
        id={stage}
        items={deals.map((d) => d.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className={s.cards}>
          {deals.map((d) => (
            <SortableCard key={d.id} deal={d} today={today} />
          ))}
          {deals.length === 0 && <p className={s.emptyColumn}>No deals here yet.</p>}
        </div>
      </SortableContext>
      {open && (
        <button type="button" className={s.add} onClick={() => onAdd(stage)}>
          + Add deal
        </button>
      )}
    </section>
  );
}
