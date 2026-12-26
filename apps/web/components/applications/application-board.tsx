"use client";

import {
  closestCenter,
  closestCorners,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import type { ApplicationStatus, TrackedApplication } from "@/lib/api";
import {
  ACTIVE_STAGES,
  type BoardColumns,
  CLOSED_STAGES,
  STAGE_LABELS,
  toColumns,
} from "@/lib/application-board";

import { EmailBadges } from "./email-badges";
import { ReminderBadges } from "./reminder-badges";

const ALL_STAGES = [...ACTIVE_STAGES, ...CLOSED_STAGES];

interface ApplicationBoardProps {
  applications: TrackedApplication[];
  onMove: (id: string, status: ApplicationStatus, beforeId: string | null) => void;
}

/**
 * With a pointer, the column is chosen only by where the pointer is, then the
 * nearest card inside it. Judging by the cards alone makes the target flip
 * between columns as they grow and shrink under the dragged card.
 */
const detectCollision: CollisionDetection = (args) => {
  const { pointerCoordinates, droppableContainers, droppableRects } = args;
  if (!pointerCoordinates) return closestCorners(args);

  const isColumn = (id: string | number) => ALL_STAGES.some((stage) => stage === id);
  const distance = (id: string | number) => {
    const rect = droppableRects.get(id);
    if (!rect) return Infinity;
    return Math.max(rect.left - pointerCoordinates.x, pointerCoordinates.x - rect.right, 0);
  };
  const [column] = droppableContainers
    .filter(({ id }) => isColumn(id))
    .sort((a, b) => distance(a.id) - distance(b.id));
  if (!column) return [];

  const cards = droppableContainers.filter(({ id }) => !isColumn(id) && distance(id) === 0);
  const nearest = closestCenter({ ...args, droppableContainers: cards });
  return nearest.length > 0 ? nearest : [{ id: column.id }];
};

const titleOf = (app: TrackedApplication | undefined) => app?.job?.title ?? "Untitled job";

export function ApplicationBoard({ applications, onMove }: ApplicationBoardProps) {
  const [showClosed, setShowClosed] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  // Order while a card is in the air; null when nothing is being dragged.
  const [draft, setDraft] = useState<BoardColumns | null>(null);

  const saved = useMemo(() => toColumns(applications), [applications]);
  const byId = useMemo(() => new Map(applications.map((app) => [app.id, app])), [applications]);
  const columns = draft ?? saved;
  const stages: readonly ApplicationStatus[] = showClosed ? ALL_STAGES : ACTIVE_STAGES;
  const closedCount = saved.rejected.length + saved.withdrawn.length;

  const sensors = useSensors(
    // A small distance (or a short hold on touch) keeps clicks and scrolling working.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  /** The column an id belongs to: either a column itself or the card's column. */
  const stageOf = (id: string, from: BoardColumns) =>
    ALL_STAGES.find((stage) => stage === id || from[stage].includes(id));

  const handleDragOver = ({ active, over }: DragOverEvent) => {
    if (!over || !draft) return;
    const id = String(active.id);
    const from = stageOf(id, draft);
    const to = stageOf(String(over.id), draft);
    if (!from || !to || from === to) return;

    const overIndex = draft[to].indexOf(String(over.id));
    const translated = active.rect.current.translated;
    const below = translated !== null && translated.top > over.rect.top + over.rect.height / 2;
    const index = overIndex === -1 ? draft[to].length : overIndex + (below ? 1 : 0);

    setDraft({
      ...draft,
      [from]: draft[from].filter((other) => other !== id),
      [to]: [...draft[to].slice(0, index), id, ...draft[to].slice(index)],
    });
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    const id = String(active.id);
    const stage = draft && stageOf(id, draft);
    setActiveId(null);
    setDraft(null);
    if (!over || !stage) return;

    const overIndex = draft[stage].indexOf(String(over.id));
    const ids =
      overIndex === -1 ? draft[stage] : arrayMove(draft[stage], draft[stage].indexOf(id), overIndex);
    if (ids.join() === saved[stage].join()) return;
    onMove(id, stage, ids[ids.indexOf(id) + 1] ?? null);
  };

  const describe = (id: string) => {
    const stage = stageOf(id, columns);
    if (!stage) return "";
    const index = columns[stage].indexOf(id);
    return index === -1
      ? STAGE_LABELS[stage]
      : `${STAGE_LABELS[stage]}, position ${String(index + 1)} of ${String(columns[stage].length)}`;
  };

  const activeApp = activeId ? byId.get(activeId) : undefined;

  return (
    <div className="flex flex-col gap-4">
      <DndContext
        // A fixed id keeps server and client markup identical.
        id="application-board"
        sensors={sensors}
        collisionDetection={detectCollision}
        onDragStart={({ active }) => {
          setActiveId(String(active.id));
          setDraft(saved);
        }}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          setActiveId(null);
          setDraft(null);
        }}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              "Press space to pick up a card, use the arrow keys to move it, space to drop it, or escape to cancel.",
          },
          announcements: {
            onDragStart: ({ active }) => `Picked up ${titleOf(byId.get(String(active.id)))}.`,
            onDragOver: ({ active, over }) =>
              over ? `${titleOf(byId.get(String(active.id)))} is over ${describe(String(over.id))}.` : undefined,
            onDragEnd: ({ active, over }) =>
              over ? `Dropped ${titleOf(byId.get(String(active.id)))} in ${describe(String(over.id))}.` : "Move cancelled.",
            onDragCancel: () => "Move cancelled.",
          },
        }}
      >
        <div
          className={`-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:px-0 ${
            activeId ? "snap-none" : ""
          }`}
        >
          {stages.map((stage) => (
            <BoardColumn key={stage} stage={stage} ids={columns[stage]}>
              {columns[stage].map((id) => {
                const app = byId.get(id);
                return app ? <SortableCard key={id} app={app} onMove={onMove} /> : null;
              })}
            </BoardColumn>
          ))}
        </div>
        <DragOverlay>
          {activeApp && (
            <div className="card rotate-2 cursor-grabbing border-brand p-4 shadow-float">
              <CardBody app={activeApp} />
            </div>
          )}
        </DragOverlay>
      </DndContext>

      <button
        type="button"
        onClick={() => setShowClosed(!showClosed)}
        aria-pressed={showClosed}
        className="btn btn-quiet btn-sm self-start"
      >
        {showClosed ? "Hide closed" : `Show closed (${String(closedCount)})`}
      </button>
    </div>
  );
}

function BoardColumn({
  stage,
  ids,
  children,
}: {
  stage: ApplicationStatus;
  ids: string[];
  children: React.ReactNode;
}) {
  const { setNodeRef } = useDroppable({ id: stage });

  return (
    <section
      ref={setNodeRef}
      aria-label={STAGE_LABELS[stage]}
      className="flex min-h-80 w-[80vw] shrink-0 snap-start flex-col rounded-2xl bg-mint-soft p-2 sm:w-64 xl:w-auto xl:min-w-52 xl:flex-1"
    >
      <h2 className="flex items-center justify-between px-2 pt-1.5 pb-3 text-sm font-bold text-ink">
        {STAGE_LABELS[stage]}
        <span className="font-normal text-ink-soft">{ids.length}</span>
      </h2>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className="flex flex-1 flex-col gap-2">
          {children}
          {ids.length === 0 && (
            <li className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-mint-line p-4 text-center text-sm text-muted">
              Drop a job here
            </li>
          )}
        </ul>
      </SortableContext>
    </section>
  );
}

function SortableCard({
  app,
  onMove,
}: {
  app: TrackedApplication;
  onMove: ApplicationBoardProps["onMove"];
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: app.id });
  // The pointer can grab the card anywhere; the keyboard uses the handle.
  const { onKeyDown, ...pointerListeners } = listeners ?? {};

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...pointerListeners}
      className={`card cursor-grab p-4 transition-colors select-none hover:border-brand ${
        isDragging ? "border-dashed border-brand opacity-40" : ""
      }`}
    >
      <CardBody
        app={app}
        handle={
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            onKeyDown={onKeyDown as React.KeyboardEventHandler | undefined}
            aria-label={`Move ${titleOf(app)}`}
            className="-mt-1 -mr-2 cursor-grab rounded-md p-1 text-faint hover:text-ink"
          >
            <GripVertical className="h-4 w-4" aria-hidden="true" />
          </button>
        }
      />
      <select
        aria-label={`Stage of ${titleOf(app)}`}
        value={app.status}
        onChange={(event) => onMove(app.id, event.target.value as ApplicationStatus, null)}
        className="mt-3 w-full cursor-pointer rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-ink-soft hover:border-brand"
      >
        {ALL_STAGES.map((stage) => (
          <option key={stage} value={stage}>
            {STAGE_LABELS[stage]}
          </option>
        ))}
      </select>
    </li>
  );
}

function CardBody({ app, handle }: { app: TrackedApplication; handle?: React.ReactNode }) {
  const score = app.job?.matchScore;

  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <Link
          href={`/applications/${app.id}`}
          draggable={false}
          className="min-w-0 text-sm font-bold text-ink hover:text-brand-deep"
        >
          {titleOf(app)}
        </Link>
        {handle}
      </div>
      <p className="mt-0.5 text-xs text-ink-soft">{app.job?.company}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {score != null && <span className="text-xs font-semibold text-brand-deep">{score}% match</span>}
        <ReminderBadges app={app} />
        <EmailBadges app={app} />
      </div>
    </>
  );
}
