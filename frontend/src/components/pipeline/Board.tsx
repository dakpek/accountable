import {
  DndContext,
  DragOverlay,
  KeyboardCode,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  getFirstCollision,
  pointerWithin,
  rectIntersection,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "../../api/client";
import { useMoveDeal } from "../../api/deals";
import { todayIso } from "../../lib/dates";
import { groupByStage } from "../../lib/pipeline";
import { STAGE_STYLE, STAGES } from "../../lib/stages";
import type { Deal, Stage } from "../../lib/types";
import { useActions } from "../Actions";
import { CardBody } from "./Card";
import { Column } from "./Column";
import { LostReasonDialog } from "./LostReasonDialog";
import { boardKeyboardCoordinates } from "./keyboard";
import s from "./pipeline.module.css";

/** Space alone picks a card up: Enter opens it (R36). */
const KEYBOARD_CODES = {
  start: [KeyboardCode.Space],
  cancel: [KeyboardCode.Esc],
  end: [KeyboardCode.Space, KeyboardCode.Enter, KeyboardCode.Tab],
};

type Items = Record<Stage, number[]>;

function idsOf(deals: Deal[]): Items {
  const board = groupByStage(deals);
  return Object.fromEntries(STAGES.map((st) => [st, board[st].map((d) => d.id)])) as Items;
}

function isStage(id: UniqueIdentifier): id is Stage {
  return typeof id === "string" && (STAGES as string[]).includes(id);
}

/** Six columns of cards: drag to change a deal's stage or its place (R30 to R36). */
export function Board({ deals }: { deals: Deal[] }) {
  const actions = useActions();
  const today = todayIso();
  const { move } = useMoveDeal({
    onError: (error, { id }) => {
      toast.error(`The move wasn't saved. ${errorMessage(error)}`);
      // The deal isn't Lost after all, so there's no reason to ask for.
      setAskLost((asking) => (asking?.id === id ? null : asking));
    },
  });
  const [dragItems, setDragItems] = useState<Items | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [askLost, setAskLost] = useState<Deal | null>(null);

  const byId = useMemo(() => new Map(deals.map((d) => [d.id, d])), [deals]);
  const saved = useMemo(() => groupByStage(deals), [deals]);
  const items = dragItems ?? idsOf(deals);

  // Collision detection for several sortable columns. The column comes from
  // the pointer alone, since columns never move; then the nearest card in that
  // column. Looking at cards in other columns lets a card flip back and forth
  // between two columns while their cards are still being measured.
  const lastOverId = useRef<UniqueIdentifier | null>(null);
  const movedToNewColumn = useRef(false);
  useEffect(() => {
    requestAnimationFrame(() => {
      movedToNewColumn.current = false;
    });
  }, [dragItems]);

  const collisionDetection: CollisionDetection = useCallback(
    (args) => {
      const columns = args.droppableContainers.filter((c) => isStage(c.id));
      const byPointer = pointerWithin({ ...args, droppableContainers: columns });
      const hits = byPointer.length > 0 ? byPointer : rectIntersection({ ...args, droppableContainers: columns });
      const stage = getFirstCollision(hits, "id");
      if (stage != null && isStage(stage)) {
        const inColumn = items[stage];
        const cards = args.droppableContainers.filter((c) => inColumn.includes(Number(c.id)));
        const overId = cards.length > 0 ? (closestCenter({ ...args, droppableContainers: cards })[0]?.id ?? stage) : stage;
        lastOverId.current = overId;
        return [{ id: overId }];
      }
      if (movedToNewColumn.current && activeId !== null) lastOverId.current = activeId;
      return lastOverId.current != null ? [{ id: lastOverId.current }] : [];
    },
    [activeId, items],
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: boardKeyboardCoordinates, keyboardCodes: KEYBOARD_CODES }),
  );

  function containerOf(id: UniqueIdentifier, current: Items = items): Stage | undefined {
    if (isStage(id)) return id;
    return STAGES.find((st) => current[st].includes(Number(id)));
  }

  function onDragStart({ active }: DragStartEvent) {
    setActiveId(Number(active.id));
    setDragItems(idsOf(deals));
  }

  // Moving over another column: put the card there for now, so it shows where it will land.
  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    setDragItems((current) => {
      if (!current) return current;
      const from = containerOf(active.id, current);
      const to = containerOf(over.id, current);
      if (!from || !to || from === to) return current;
      movedToNewColumn.current = true;
      const id = Number(active.id);
      const target = current[to];
      let index = target.length;
      if (!isStage(over.id)) {
        const overIndex = target.indexOf(Number(over.id));
        const translated = active.rect.current.translated;
        const below = translated && translated.top > over.rect.top + over.rect.height / 2;
        index = overIndex >= 0 ? overIndex + (below ? 1 : 0) : target.length;
      }
      return {
        ...current,
        [from]: current[from].filter((x) => x !== id),
        [to]: [...target.slice(0, index), id, ...target.slice(index)],
      };
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const id = Number(active.id);
    const current = dragItems;
    setActiveId(null);
    setDragItems(null);
    const deal = byId.get(id);
    if (!over || !current || !deal) return;
    const stage = containerOf(over.id, current);
    if (!stage) return;
    let column = current[stage];
    if (!column.includes(id)) {
      // Dropped in another column before a drag-over event put it there.
      const at = isStage(over.id) ? column.length : column.indexOf(Number(over.id));
      column = [...column.slice(0, at < 0 ? column.length : at), id, ...column.slice(at < 0 ? column.length : at)];
    } else if (!isStage(over.id)) {
      const from = column.indexOf(id);
      const to = column.indexOf(Number(over.id));
      if (from >= 0 && to >= 0 && from !== to) column = arrayMove(column, from, to);
    }
    const index = Math.max(0, column.indexOf(id));
    if (stage === deal.stage && index === saved[stage].findIndex((d) => d.id === id)) return;
    move({ id, stage, index });
    if (stage === "lost" && deal.stage !== "lost") setAskLost(deal);
  }

  function saveLostReason(reason: string | null) {
    const deal = askLost;
    setAskLost(null);
    if (!deal || !reason) return;
    // The move has happened; this only adds the reason, keeping its place.
    const position = groupByStage(deals).lost.findIndex((d) => d.id === deal.id);
    move({ id: deal.id, stage: "lost", index: Math.max(0, position), lost_reason: reason });
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${byId.get(Number(active.id))?.name}. Use the arrow keys to move it, Space to drop it.`,
    onDragOver: ({ active, over }) =>
      over ? `${byId.get(Number(active.id))?.name} is over ${STAGE_STYLE[containerOf(over.id) ?? "new"].label}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `Dropped ${byId.get(Number(active.id))?.name} in ${STAGE_STYLE[containerOf(over.id) ?? "new"].label}.` : "Move cancelled.",
    onDragCancel: () => "Move cancelled.",
  };

  const active = activeId !== null ? byId.get(activeId) : undefined;

  return (
    <div className={s.scroller}>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setActiveId(null);
          setDragItems(null);
        }}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable: "To move a deal, press Space to pick it up, use the arrow keys to move it, and press Space again to drop it. Press Escape to cancel. Press Enter to open it.",
          },
        }}
      >
        <div className={s.board} data-testid="board">
          {STAGES.map((stage) => (
            <Column
              key={stage}
              stage={stage}
              deals={items[stage].map((id) => byId.get(id)!).filter(Boolean)}
              saved={saved[stage]}
              today={today}
              onAdd={(st) => actions.newDeal({ stage: st })}
            />
          ))}
        </div>
        <DragOverlay>{active ? <CardBody deal={active} today={today} dragging /> : null}</DragOverlay>
      </DndContext>
      {askLost && <LostReasonDialog dealName={askLost.name} onDone={saveLostReason} />}
    </div>
  );
}
