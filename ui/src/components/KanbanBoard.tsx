import { tr } from "@/i18n";
import { uiStyle } from "@/lib/ui-refresh";
import { AgentIdentity } from "@/components/AgentIdentity";
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "@/lib/router";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import { useDroppable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { StatusIcon } from "./StatusIcon";
import { PriorityIcon } from "./PriorityIcon";
import { SHOW_TASK_PRIORITY_UI } from "../lib/ui-flags";
import { Identity } from "./Identity";
import type { Goal, Issue, IssueDisplayStatus, IssueStatus, Project } from "@paperclipai/shared";
import { AlertTriangle, Briefcase, CircleDashed, Flag, FolderKanban, UserRound } from "lucide-react";
import { isSuccessfulRunHandoffRequired } from "../lib/successful-run-handoff";
import { collectSubtreeLiveCounts } from "../lib/liveIssueIds";
import { ANALYTICS_WORK_CONTENT_CLASS } from "@/lib/analytics/privacy";
import { cn } from "../lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { brandChipBadge, issueStatusText } from "@/lib/status-colors";
import { HorizontalScrollViewport } from "./HorizontalScrollViewport";

export const KANBAN_BOARD_HIGH_VOLUME_THRESHOLD = 100;
export const KANBAN_COLUMN_PAGE_SIZE_OPTIONS = [10, 25, 50] as const;
export type KanbanColumnPageSize = (typeof KANBAN_COLUMN_PAGE_SIZE_OPTIONS)[number];
export const KANBAN_COLUMN_DEFAULT_PAGE_SIZE: KanbanColumnPageSize = 10;
export const KANBAN_COLUMN_INITIAL_VISIBLE_LIMIT = KANBAN_COLUMN_DEFAULT_PAGE_SIZE;
export const KANBAN_COLUMN_REVEAL_INCREMENT = KANBAN_COLUMN_DEFAULT_PAGE_SIZE;
export const KANBAN_COLD_STATUSES = ["backlog", "done", "cancelled"] as const;

/** How the board partitions its cards into columns. `status` is the classic
 *  workflow board; the other dimensions classify work by business. */
export const KANBAN_GROUP_BY_VALUES = ["business", "status", "assignee", "project"] as const;
export type KanbanGroupBy = (typeof KANBAN_GROUP_BY_VALUES)[number];

export const boardStatuses = [
  "backlog",
  "todo",
  "in_progress",
  "monitoring",
  "in_review",
  "blocked",
  "done",
  "cancelled",
] as const satisfies readonly IssueDisplayStatus[];

const defaultKanbanColumnTone = {
  rail: "border-border bg-muted/20",
  railOver: "bg-accent/50 ring-1 ring-primary/20",
  header: "text-muted-foreground",
  count: uiStyle("text-muted-foreground/60", "text-muted-foreground"),
  body: "bg-muted/20",
  bodyOver: "bg-accent/40",
  card: "",
};

// Every column carries a status-hued tint (matching the app-wide status
// vocabulary: gray backlog, amber todo, blue in-progress, violet review,
// red blocked, green done) so no column reads as accidentally unstyled.
export const kanbanColumnTones: Partial<Record<IssueDisplayStatus, typeof defaultKanbanColumnTone>> = {
  backlog: {
    rail: "border-border bg-muted/30",
    railOver: uiStyle("bg-muted/50 ring-1 ring-neutral-400/25", "bg-muted/50 ring-1 ring-muted-foreground/30"),
    header: "text-muted-foreground",
    count: uiStyle("text-muted-foreground/60", "text-muted-foreground"),
    body: "bg-muted/30 ring-1 ring-inset ring-border/50",
    bodyOver: uiStyle("bg-muted/50 ring-1 ring-inset ring-neutral-400/25", "bg-muted/50 ring-1 ring-inset ring-muted-foreground/30"),
    card: "",
  },
  todo: {
    rail: uiStyle("border-amber-500/25 bg-amber-50/60 dark:bg-amber-950/20", "border-warning/25 bg-warning-surface"),
    railOver: uiStyle("bg-amber-100/70 ring-1 ring-amber-500/25 dark:bg-amber-950/35", "bg-warning/15 ring-1 ring-warning/50"),
    header: uiStyle("text-amber-700 dark:text-amber-300", issueStatusText.todo),
    count: uiStyle("text-amber-700/65 dark:text-amber-300/65", issueStatusText.todo),
    body: uiStyle("bg-amber-50/45 ring-1 ring-inset ring-amber-500/15 dark:bg-amber-950/15", "bg-warning-surface/60 ring-1 ring-inset ring-warning/15"),
    bodyOver: uiStyle("bg-amber-100/70 ring-1 ring-inset ring-amber-500/25 dark:bg-amber-950/30", "bg-warning/15 ring-1 ring-inset ring-warning/50"),
    card: "",
  },
  in_progress: {
    rail: uiStyle("border-blue-500/25 bg-blue-50/60 dark:bg-blue-950/20", "border-info/25 bg-info-surface"),
    railOver: uiStyle("bg-blue-100/70 ring-1 ring-blue-500/25 dark:bg-blue-950/35", "bg-info/15 ring-1 ring-info/50"),
    header: uiStyle("text-blue-700 dark:text-blue-300", issueStatusText.in_progress),
    count: uiStyle("text-blue-700/65 dark:text-blue-300/65", issueStatusText.in_progress),
    body: uiStyle("bg-blue-50/45 ring-1 ring-inset ring-blue-500/15 dark:bg-blue-950/15", "bg-info-surface/60 ring-1 ring-inset ring-info/15"),
    bodyOver: uiStyle("bg-blue-100/70 ring-1 ring-inset ring-blue-500/25 dark:bg-blue-950/30", "bg-info/15 ring-1 ring-inset ring-info/50"),
    card: "",
  },
  blocked: {
    rail: uiStyle("border-red-500/25 bg-red-50/60 dark:bg-red-950/20", "border-destructive/25 bg-danger-surface"),
    railOver: uiStyle("bg-red-100/70 ring-1 ring-red-500/25 dark:bg-red-950/35", "bg-destructive/15 ring-1 ring-destructive/50"),
    header: uiStyle("text-red-700 dark:text-red-300", issueStatusText.blocked),
    count: uiStyle("text-red-700/65 dark:text-red-300/65", issueStatusText.blocked),
    body: uiStyle("bg-red-50/45 ring-1 ring-inset ring-red-500/15 dark:bg-red-950/15", "bg-danger-surface/60 ring-1 ring-inset ring-destructive/15"),
    bodyOver: uiStyle("bg-red-100/70 ring-1 ring-inset ring-red-500/25 dark:bg-red-950/30", "bg-destructive/15 ring-1 ring-inset ring-destructive/50"),
    card: "",
  },
  in_review: {
    rail: uiStyle("border-violet-500/25 bg-violet-50/60 dark:bg-violet-950/20", "border-review/25 bg-review-surface"),
    railOver: uiStyle("bg-violet-100/70 ring-1 ring-violet-500/25 dark:bg-violet-950/35", "bg-review/15 ring-1 ring-review/50"),
    header: uiStyle("text-violet-700 dark:text-violet-300", issueStatusText.in_review),
    count: uiStyle("text-violet-700/65 dark:text-violet-300/65", issueStatusText.in_review),
    body: uiStyle("bg-violet-50/45 ring-1 ring-inset ring-violet-500/15 dark:bg-violet-950/15", "bg-review-surface/60 ring-1 ring-inset ring-review/15"),
    bodyOver: uiStyle("bg-violet-100/70 ring-1 ring-inset ring-violet-500/25 dark:bg-violet-950/30", "bg-review/15 ring-1 ring-inset ring-review/50"),
    card: "",
  },
  done: {
    rail: uiStyle("border-green-500/25 bg-green-50/60 dark:bg-green-950/20", "border-success/25 bg-success-surface"),
    railOver: uiStyle("bg-green-100/70 ring-1 ring-green-500/25 dark:bg-green-950/35", "bg-success/15 ring-1 ring-success/50"),
    header: uiStyle("text-green-700 dark:text-green-300", issueStatusText.done),
    count: uiStyle("text-green-700/65 dark:text-green-300/65", issueStatusText.done),
    body: uiStyle("bg-green-50/45 ring-1 ring-inset ring-green-500/15 dark:bg-green-950/15", "bg-success-surface/60 ring-1 ring-inset ring-success/15"),
    bodyOver: uiStyle("bg-green-100/70 ring-1 ring-inset ring-green-500/25 dark:bg-green-950/30", "bg-success/15 ring-1 ring-inset ring-success/50"),
    card: "",
  },
  cancelled: {
    rail: uiStyle("border-neutral-300/70 bg-muted/25 opacity-80 dark:border-neutral-700/70 dark:bg-neutral-900/20", "border-border bg-muted/25"),
    railOver: uiStyle("bg-muted/45 opacity-90 ring-1 ring-neutral-400/25 dark:bg-neutral-900/35", "bg-muted/45 ring-1 ring-muted-foreground/30"),
    header: uiStyle("text-muted-foreground/80", "text-muted-foreground"),
    count: uiStyle("text-muted-foreground/50", "text-muted-foreground"),
    body: "bg-muted/25 ring-1 ring-inset ring-border/50",
    bodyOver: uiStyle("bg-muted/45 ring-1 ring-inset ring-neutral-400/25", "bg-muted/45 ring-1 ring-inset ring-muted-foreground/30"),
    card: uiStyle("bg-muted/35 text-muted-foreground opacity-80 hover:shadow-none", "bg-muted/35 text-muted-foreground hover:shadow-none"),
  },
};

export function getKanbanColumnTone(status: IssueDisplayStatus) {
  return kanbanColumnTones[status === "monitoring" ? "in_progress" : status] ?? defaultKanbanColumnTone;
}

// Business columns are not status lanes, so they all share one calm, brand-
// neutral tint and let the column title carry the meaning.
const businessColumnTone = {
  rail: uiStyle("border-teal-500/25 bg-teal-50/50 dark:border-teal-400/20 dark:bg-teal-950/20", "border-border bg-muted/30"),
  railOver: uiStyle("bg-teal-100/60 ring-1 ring-teal-500/25 dark:bg-teal-950/35", "bg-muted/50 ring-1 ring-muted-foreground/30"),
  header: uiStyle("text-teal-800 dark:text-teal-200", "text-foreground"),
  count: uiStyle("text-teal-700/70 dark:text-teal-300/70", "text-muted-foreground"),
  body: uiStyle("bg-teal-50/35 ring-1 ring-inset ring-teal-500/15 dark:bg-teal-950/15", "bg-muted/30 ring-1 ring-inset ring-border/50"),
  bodyOver: uiStyle("bg-teal-100/60 ring-1 ring-inset ring-teal-500/30 dark:bg-teal-950/30", "bg-muted/50 ring-1 ring-inset ring-muted-foreground/30"),
  card: "",
};

const neutralColumnTone = {
  rail: "border-border bg-muted/20",
  railOver: "bg-muted/40 ring-1 ring-muted-foreground/20",
  header: "text-muted-foreground",
  count: "text-muted-foreground/70",
  body: "bg-muted/20 ring-1 ring-inset ring-border/50",
  bodyOver: "bg-muted/40",
  card: "",
};

function statusLabel(status: string): string {
  return status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function resolveKanbanTargetStatus(overId: string, issues: Issue[]): IssueStatus | null {
  if ((boardStatuses as readonly string[]).includes(overId)) {
    return overId === "monitoring" ? null : overId as IssueStatus;
  }
  const target = issues.find((issue) => issue.id === overId);
  return target?.displayStatus === "monitoring" ? null : target?.status ?? null;
}

interface Agent {
  id: string;
  name: string;
}

interface BoardColumnModel {
  id: string;
  label: string;
  caption?: string;
  icon?: ReactNode;
  tone: typeof defaultKanbanColumnTone;
  issues: Issue[];
  droppable: boolean;
}

const UNLINKED_GOAL_KEY = "__unlinked_goal__";
const UNASSIGNED_KEY = "__unassigned__";
const NO_PROJECT_KEY = "__no_project__";

interface KanbanBoardProps {
  issues: Issue[];
  agents?: Agent[];
  goals?: Goal[];
  projectById?: ReadonlyMap<string, Pick<Project, "name" | "color">>;
  showProjects?: boolean;
  groupBy?: KanbanGroupBy;
  liveIssueIds?: Set<string>;
  compactCards?: boolean;
  collapsedStatuses?: string[];
  initialVisibleCount?: number;
  revealIncrement?: number;
  /** Proposed clipping indicators, with a single horizontal scroll owner. */
  showOverflowFades?: boolean;
  onUpdateIssue: (id: string, data: Record<string, unknown>) => void;
  /** Called when a card is dropped into another business column. */
  onMoveIssueToGroup?: (issue: Issue, groupKey: string) => void;
  /** Opens the create dialog pre-filtered to a business column. */
  onCreateInGroup?: (group: { key: string; label: string }) => void;
}

/* ── Droppable Column ── */

function KanbanColumn({
  column,
  issues,
  agents,
  projectById,
  liveIssueIds,
  subtreeLiveCounts,
  compactCards = false,
  collapsed = false,
  visibleCount,
  revealIncrement,
  onShowMore,
  onCreate,
}: {
  column: BoardColumnModel;
  issues: Issue[];
  agents?: Agent[];
  projectById?: KanbanBoardProps["projectById"];
  liveIssueIds?: Set<string>;
  subtreeLiveCounts?: ReadonlyMap<string, number>;
  compactCards?: boolean;
  collapsed?: boolean;
  visibleCount: number;
  revealIncrement: number;
  onShowMore: () => void;
  onCreate?: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    disabled: !column.droppable,
    data: { groupKey: column.id },
  });

  const isEmpty = issues.length === 0;
  const visibleIssues = collapsed ? [] : issues.slice(0, visibleCount);
  const hiddenCount = Math.max(issues.length - visibleIssues.length, 0);
  const nextRevealCount = Math.min(revealIncrement, hiddenCount);
  const tone = column.tone;

  if (collapsed) {
    return (
      <div
        ref={setNodeRef}
        className={cn(
          "flex min-h-(--sz-220px) w-(--sz-52px) shrink-0 flex-col items-center rounded-md border px-1.5 py-2 transition-colors",
          tone.rail,
          isOver && tone.railOver,
        )}
        title={`${column.label}: ${issues.length}`}
      >
        {column.icon ?? <StatusIcon status={column.id as IssueDisplayStatus} />}
        <span className={cn("mt-2 [writing-mode:vertical-rl] rotate-180 text-(length:--text-nano) font-semibold uppercase tracking-wide", tone.header)}>
          {column.label}
        </span>
        <Badge variant="ghost" className={cn("count-status mt-auto bg-background px-1.5 text-(length:--text-nano) tabular-nums", tone.header)}>
          {issues.length}
        </Badge>
      </div>
    );
  }

  return (
    <div className="flex flex-col shrink-0 min-w-(--sz-260px) w-(--sz-260px)">
      <div className="flex items-center gap-2 px-3 py-2 mb-1">
        {column.icon ?? <StatusIcon status={column.id as IssueDisplayStatus} />}
        <span
          className={cn("min-w-0 truncate text-xs font-semibold uppercase tracking-wide", tone.header)}
          title={column.caption ?? column.label}
        >
          {column.label}
        </span>
        <span className={cn("count-badge count-status ml-auto text-xs tabular-nums", tone.count)}>
          {issues.length}
        </span>
        {onCreate ? (
          <button
            type="button"
            className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-background/70 hover:text-foreground"
            onClick={onCreate}
            title={`${tr("New task in")} ${column.label}`}
            aria-label={`${tr("New task in")} ${column.label}`}
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M8 3v10M3 8h10" strokeLinecap="round" />
            </svg>
          </button>
        ) : null}
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "flex-1 min-h-(--sz-120px) rounded-md p-2 space-y-1 transition-colors",
          isOver ? tone.bodyOver : tone.body,
        )}
      >
        {/* Hidden cards are intentionally excluded from sort targets until revealed. */}
        <SortableContext
          items={visibleIssues.map((i) => i.id)}
          strategy={verticalListSortingStrategy}
        >
          {visibleIssues.map((issue) => (
            <KanbanCard
              key={issue.id}
              issue={issue}
              agents={agents}
              project={issue.projectId ? projectById?.get(issue.projectId) : undefined}
              isLive={liveIssueIds?.has(issue.id)}
              subtreeLiveCount={subtreeLiveCounts?.get(issue.id) ?? 0}
              compact={compactCards}
              className={tone.card}
            />
          ))}
        </SortableContext>
        {hiddenCount > 0 ? (
          <button
            type="button"
            className="mt-1 flex w-full items-center justify-center rounded-md border border-dashed border-border bg-background/70 px-2 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
            onClick={onShowMore}
          > {tr("Show")} {nextRevealCount} {tr("more")} </button>
        ) : null}
        {issues.length > 0 && (hiddenCount > 0 || issues.length >= visibleCount) ? (
          <p className="px-1 pt-1 text-(length:--text-micro) text-muted-foreground"> {tr("Showing")} {visibleIssues.length} {tr("of")} {issues.length}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/* ── Draggable Card ── */

function KanbanCard({
  issue,
  agents,
  project,
  isLive,
  subtreeLiveCount = 0,
  isOverlay,
  compact = false,
  className,
}: {
  issue: Issue;
  agents?: Agent[];
  project?: Pick<Project, "name" | "color">;
  isLive?: boolean;
  subtreeLiveCount?: number;
  isOverlay?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: issue.id, data: { issue } });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const agentName = (id: string | null) => {
    if (!id || !agents) return null;
    return agents.find((a) => a.id === id)?.name ?? null;
  };

  return (
    <Card
      ref={setNodeRef}
      data-issue-row-details={issue.id}
      style={style}
      {...attributes}
      {...listeners}
      className={cn(
        "block cursor-grab active:cursor-grabbing transition-shadow",
        isDragging && !isOverlay ? "opacity-30" : "",
        isOverlay ? "shadow-lg ring-1 ring-primary/20" : "hover:shadow-sm",
        compact ? "p-2" : "p-2.5",
        className,
      )}
    >
      <Link
        to={`/issues/${issue.identifier ?? issue.id}`}
        disableIssueQuicklook
        className="block no-underline text-inherit"
        onClick={(e) => {
          // Prevent navigation during drag
          if (isDragging) e.preventDefault();
        }}
      >
        <div className={`flex items-start gap-1.5 ${compact ? "mb-1" : "mb-1.5"}`}>
          <span className="text-xs text-muted-foreground font-mono shrink-0">
            {issue.identifier ?? issue.id.slice(0, 8)}
          </span>
          {isSuccessfulRunHandoffRequired(issue) ? (
            <Badge variant="outline"
              className={uiStyle("border-amber-400/45 bg-amber-50/60 px-1.5 text-(length:--text-nano) text-amber-700 dark:border-amber-300/35 dark:bg-amber-400/10 dark:text-amber-300", "border-warning/30 bg-warning-surface px-1.5 text-(length:--text-nano) text-warning")}
              title={tr("This task needs a next step")}
              aria-label={tr("Needs next step")}
            >
              <AlertTriangle className="h-3 w-3" />{tr("Next step")}{" "}</Badge>
          ) : null}
          {isLive && (
            <span className={`inline-flex shrink-0 items-center gap-1 text-(length:--text-nano) font-medium ${uiStyle("text-blue-600 dark:text-blue-400", "text-info")}`}>
              <span className="relative flex h-2 w-2">
                <span className={`animate-pulse absolute inline-flex h-full w-full rounded-full ${uiStyle("bg-blue-400", "bg-interactive")} opacity-75`} />
                <span className={uiStyle("relative inline-flex rounded-full h-2 w-2 bg-blue-500", "relative inline-flex rounded-full h-2 w-2 bg-interactive")} />
              </span>
              {compact ? tr("Live") : null}
            </span>
          )}
          {!isLive && subtreeLiveCount > 0 && (
            <Badge variant="outline"
              className="border-border px-1.5 text-(length:--text-nano) text-muted-foreground"
              title={tr("{{v0}} sub-task{{v1}} running below", { v0: subtreeLiveCount, v1: subtreeLiveCount === 1 ? "" : "s" })}
            >
              <span className="h-2 w-2 shrink-0 rounded-full border border-muted-foreground/60" aria-hidden="true" />
              {subtreeLiveCount}{" "}{tr("live below")}{" "}</Badge>
          )}
        </div>
        <p className={cn(compact ? "mb-1.5 text-xs" : "mb-2 text-sm", "leading-snug line-clamp-2", ANALYTICS_WORK_CONTENT_CLASS)}>{issue.title}</p>
        <div className="flex items-center gap-2 min-w-0">
          {/* PAP-411: priority UI hidden behind SHOW_TASK_PRIORITY_UI. */}
          {SHOW_TASK_PRIORITY_UI && <PriorityIcon priority={issue.priority} />}
          {issue.assigneeAgentId && (() => {
            const name = agentName(issue.assigneeAgentId);
            return name ? (
              <AgentIdentity agent={agents?.find((agent) => agent.id === issue.assigneeAgentId) ?? { id: issue.assigneeAgentId, name }} size="xs" />
            ) : (
              <span className="text-xs text-muted-foreground font-mono">
                {issue.assigneeAgentId.slice(0, 8)}
              </span>
            );
          })()}
        </div>
        {project ? (
          <Badge variant="outline" className={cn(brandChipBadge.gray, "mt-2 max-w-full min-w-0")} title={project.name}>
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: project.color ?? "var(--muted-foreground)" }}
            />
            <span className="truncate">{project.name}</span>
          </Badge>
        ) : null}
      </Link>
    </Card>
  );
}

/* ── Main Board ── */

export function KanbanBoard({
  issues,
  agents,
  goals = [],
  projectById,
  showProjects = false,
  groupBy = "status",
  liveIssueIds,
  compactCards = false,
  collapsedStatuses = [],
  initialVisibleCount = KANBAN_COLUMN_INITIAL_VISIBLE_LIMIT,
  revealIncrement = KANBAN_COLUMN_REVEAL_INCREMENT,
  showOverflowFades = false,
  onUpdateIssue,
  onMoveIssueToGroup,
  onCreateInGroup,
}: KanbanBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const paginationKey = `${initialVisibleCount}:${revealIncrement}`;
  const [visibleState, setVisibleState] = useState<{
    paginationKey: string;
    counts: Record<string, number>;
  }>({ paginationKey, counts: {} });
  const visibleCountByStatus = visibleState.paginationKey === paginationKey ? visibleState.counts : {};
  const collapsedStatusSet = useMemo(() => new Set(collapsedStatuses), [collapsedStatuses]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const columns = useMemo<BoardColumnModel[]>(() => {
    if (groupBy === "status") {
      return boardStatuses.map((status) => {
        const statusIssues = issues.filter((issue) => (issue.displayStatus ?? issue.status) === status);
        return {
          id: status,
          label: statusLabel(status),
          tone: getKanbanColumnTone(status),
          issues: statusIssues,
          droppable: status !== "monitoring",
        };
      });
    }

    const businessTone = businessColumnTone;
    const columns: BoardColumnModel[] = [];
    if (groupBy === "business") {
      const goalById = new Map(goals.map((goal) => [goal.id, goal]));
      const orderedGoals = [...goals].sort((a, b) => {
        const byCreated = String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? ""));
        return byCreated !== 0 ? byCreated : a.title.localeCompare(b.title);
      });
      const grouped = new Map<string, Issue[]>();
      for (const goal of orderedGoals) grouped.set(goal.id, []);
      const unlinked: Issue[] = [];
      for (const issue of issues) {
        const key = issue.goalId && goalById.has(issue.goalId) ? issue.goalId : UNLINKED_GOAL_KEY;
        if (key === UNLINKED_GOAL_KEY) unlinked.push(issue);
        else grouped.get(key)!.push(issue);
      }
      for (const goal of orderedGoals) {
        columns.push({
          id: goal.id,
          label: goal.title,
          caption: goal.description ?? goal.title,
          icon: <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
          tone: businessTone,
          issues: grouped.get(goal.id) ?? [],
          droppable: true,
        });
      }
      // The catch-all only appears when something actually lacks a business goal.
      if (unlinked.length > 0 || issues.length === 0) {
        columns.push({
          id: UNLINKED_GOAL_KEY,
          label: tr("Unclassified"),
          caption: tr("Tasks without a business goal"),
          icon: <CircleDashed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
          tone: neutralColumnTone,
          issues: unlinked,
          droppable: false,
        });
      }
      return columns;
    }

    if (groupBy === "assignee") {
      const agentIds = new Set<string>();
      for (const issue of issues) {
        if (issue.assigneeAgentId) agentIds.add(issue.assigneeAgentId);
      }
      const orderedAgents = [...(agents ?? [])].filter((agent) => agentIds.has(agent.id));
      const grouped = new Map<string, Issue[]>();
      for (const agent of orderedAgents) grouped.set(agent.id, []);
      const unassigned: Issue[] = [];
      for (const issue of issues) {
        if (issue.assigneeAgentId && grouped.has(issue.assigneeAgentId)) {
          grouped.get(issue.assigneeAgentId)!.push(issue);
        } else if (!issue.assigneeAgentId) {
          unassigned.push(issue);
        }
      }
      for (const agent of orderedAgents) {
        columns.push({
          id: agent.id,
          label: agent.name,
          icon: <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
          tone: businessTone,
          issues: grouped.get(agent.id) ?? [],
          droppable: true,
        });
      }
      if (unassigned.length > 0 || issues.length === 0) {
        columns.push({
          id: UNASSIGNED_KEY,
          label: tr("Unassigned"),
          icon: <CircleDashed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
          tone: neutralColumnTone,
          issues: unassigned,
          droppable: false,
        });
      }
      return columns;
    }

    // project
    const projectIds = new Set<string>();
    for (const issue of issues) {
      if (issue.projectId) projectIds.add(issue.projectId);
    }
    const orderedProjects = [...projectIds].sort((a, b) =>
      (projectById?.get(a)?.name ?? a).localeCompare(projectById?.get(b)?.name ?? b));
    const grouped = new Map<string, Issue[]>();
    for (const projectId of orderedProjects) grouped.set(projectId, []);
    const noProject: Issue[] = [];
    for (const issue of issues) {
      if (issue.projectId && grouped.has(issue.projectId)) grouped.get(issue.projectId)!.push(issue);
      else if (!issue.projectId) noProject.push(issue);
    }
    for (const projectId of orderedProjects) {
      const project = projectById?.get(projectId);
      columns.push({
        id: projectId,
        label: project?.name ?? projectId.slice(0, 8),
        icon: <FolderKanban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
        tone: businessTone,
        issues: grouped.get(projectId) ?? [],
        droppable: true,
      });
    }
    if (noProject.length > 0 || issues.length === 0) {
      columns.push({
        id: NO_PROJECT_KEY,
        label: tr("No Project"),
        icon: <CircleDashed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
        tone: neutralColumnTone,
        issues: noProject,
        droppable: false,
      });
    }
    return columns;
  }, [agents, goals, groupBy, issues, projectById]);

  const activeIssue = useMemo(
    () => (activeId ? issues.find((i) => i.id === activeId) : null),
    [activeId, issues]
  );

  const subtreeLiveCounts = useMemo(
    () => collectSubtreeLiveCounts(issues, liveIssueIds ?? new Set<string>()),
    [issues, liveIssueIds],
  );

  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id as string);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null);
    const { active, over } = event;
    if (!over) return;

    const issueId = active.id as string;
    const issue = issues.find((i) => i.id === issueId);
    if (!issue) return;

    if (groupBy === "status") {
      // Determine target status: the "over" could be a column id (status string)
      // or another card's id. Find which column the "over" belongs to.
      const targetStatus = resolveKanbanTargetStatus(over.id as string, issues);

      if (targetStatus && targetStatus !== issue.status) {
        onUpdateIssue(issueId, { status: targetStatus });
      }
      return;
    }

    if (!onMoveIssueToGroup) return;
    const overId = over.id as string;
    const targetColumn = columns.find((column) => column.id === overId)
      ?? columns.find((column) => column.issues.some((candidate) => candidate.id === overId));
    if (!targetColumn || !targetColumn.droppable) return;
    const currentColumn = columns.find((column) => column.issues.some((candidate) => candidate.id === issue.id));
    if (currentColumn?.id === targetColumn.id) return;
    onMoveIssueToGroup(issue, targetColumn.id);
  }

  function handleDragOver(_event: DragOverEvent) {
    // Could be used for visual feedback; keeping simple for now
  }

  const renderedColumns = columns.map((column) => (
    <KanbanColumn
      key={column.id}
      column={column}
      projectById={showProjects ? projectById : undefined}
      issues={column.issues}
      agents={agents}
      liveIssueIds={liveIssueIds}
      subtreeLiveCounts={subtreeLiveCounts}
      compactCards={compactCards}
      // Status lanes can collapse as "cold"; other dimensions keep every business column visible.
      collapsed={groupBy === "status"
        && (collapsedStatusSet.has(column.id) || (collapsedStatusSet.size > 0 && column.issues.length === 0))}
      visibleCount={visibleCountByStatus[column.id] ?? initialVisibleCount}
      revealIncrement={revealIncrement}
      onShowMore={() => {
        setVisibleState((current) => {
          const counts = current.paginationKey === paginationKey ? current.counts : {};
          return { paginationKey, counts: { ...counts, [column.id]: (counts[column.id] ?? initialVisibleCount) + revealIncrement } };
        });
      }}
      onCreate={onCreateInGroup ? () => onCreateInGroup({ key: column.id, label: column.label }) : undefined}
    />
  ));

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      {showOverflowFades
        ? <HorizontalScrollViewport label={tr("Task board columns")} contentClassName="flex gap-3 pb-4 px-2">{renderedColumns}</HorizontalScrollViewport>
        : <div className="flex gap-3 overflow-x-auto pb-4 -mx-2 px-2">{renderedColumns}</div>}
      <DragOverlay>
        {activeIssue ? (
          <KanbanCard
            issue={activeIssue}
            agents={agents}
            project={showProjects && activeIssue.projectId ? projectById?.get(activeIssue.projectId) : undefined}
            isOverlay
            compact={compactCards}
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
