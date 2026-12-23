import { tr } from "@/i18n";
import type { ComponentProps, ReactNode, Ref } from "react";
import { ChevronDown, CirclePlus, Columns3, Layers, List, ListTree } from "lucide-react";
import { IssueFiltersPopover } from "./IssueFiltersPopover";
import { Button } from "./ui/button";
import { ToolbarSearch } from "./ToolbarSearch";
import { FlyoutHeader, FlyoutOptions } from "./ui/flyout";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import { taskListViews as views, type TaskListView } from "@/lib/task-list-views";
import type { KanbanGroupBy } from "./KanbanBoard";

const BOARD_GROUP_OPTIONS: ReadonlyArray<{ value: KanbanGroupBy; label: string }> = [
  { value: "business", label: "Business" },
  { value: "status", label: "Status" },
  { value: "assignee", label: "Responsible" },
  { value: "project", label: "Project" },
];

/** Canonical proposed task toolbar; review under Components / Toolbars / Tasks. */
export function TaskListToolbar({ view, onViewChange, viewOptions = views, viewControl, query, onQueryChange, searchRef, layout, onLayoutChange, boardGroupBy, onBoardGroupByChange, allExpanded, onToggleExpanded, onNewTask, filters }: {
  view: TaskListView;
  onViewChange: (view: TaskListView) => void;
  viewOptions?: readonly { value: TaskListView; label: string }[];
  viewControl?: ReactNode;
  query: string;
  onQueryChange: (query: string) => void;
  searchRef?: Ref<HTMLInputElement>;
  layout: "list" | "board";
  onLayoutChange: (layout: "list" | "board") => void;
  boardGroupBy?: KanbanGroupBy;
  onBoardGroupByChange?: (groupBy: KanbanGroupBy) => void;
  allExpanded: boolean;
  onToggleExpanded: () => void;
  onNewTask: () => void;
  filters: ComponentProps<typeof IssueFiltersPopover>;
}) {
  return (
    <div data-canonical-toolbar="tasks" className="design-page-toolbar" role="toolbar" aria-label={tr("Task list controls")}>
      {viewControl ?? <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" className="design-toolbar-button design-view-trigger" aria-label={tr("任务视图：{{view}}", { view: tr(viewOptions.find(option => option.value === view)!.label) })}>{tr(viewOptions.find(option => option.value === view)!.label)}<ChevronDown aria-hidden /></Button></DropdownMenuTrigger>
        <DropdownMenuContent collisionPadding={8} align="start" className="task-list-options" aria-label={tr("Task views")}>
          <DropdownMenuLabel asChild><FlyoutHeader className="task-list-options-heading">{tr("Views")}</FlyoutHeader></DropdownMenuLabel>
          <DropdownMenuRadioGroup asChild value={view} onValueChange={value => onViewChange(value as TaskListView)}><FlyoutOptions className="task-list-options-items">
            {viewOptions.map(option => <DropdownMenuRadioItem className="task-list-options-item" key={option.value} value={option.value}>{tr(option.label)}</DropdownMenuRadioItem>)}
          </FlyoutOptions></DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>}
      <ToolbarSearch query={query} onQueryChange={onQueryChange} inputRef={searchRef} label={tr("Search tasks")} placeholder={tr("Search tasks…")} />
      <div className="design-view-toggle" role="group" aria-label={tr("Task layout")}>
        {[{ value: "list", label: "List view", icon: List }, { value: "board", label: "Board view", icon: Columns3 }].map(({ value, label, icon: Icon }) => (
          <Tooltip key={value}><TooltipTrigger asChild><Button variant="ghost" className="design-toolbar-button design-toolbar-icon" aria-label={tr(label)} aria-pressed={layout === value} onClick={() => onLayoutChange(value as "list" | "board")}><Icon aria-hidden /></Button></TooltipTrigger><TooltipContent>{tr(label)}</TooltipContent></Tooltip>
        ))}
      </div>
      {layout === "board" && boardGroupBy && onBoardGroupByChange ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="design-toolbar-button" aria-label={`${tr("Group board by")}：${tr(BOARD_GROUP_OPTIONS.find(option => option.value === boardGroupBy)?.label ?? "Status")}`}>
              <Layers aria-hidden />{tr(BOARD_GROUP_OPTIONS.find(option => option.value === boardGroupBy)?.label ?? "Status")}<ChevronDown aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent collisionPadding={8} align="start" className="task-list-options" aria-label={tr("Group board by")}>
            <DropdownMenuLabel asChild><FlyoutHeader className="task-list-options-heading">{tr("Group board by")}</FlyoutHeader></DropdownMenuLabel>
            <DropdownMenuRadioGroup value={boardGroupBy} onValueChange={value => onBoardGroupByChange(value as KanbanGroupBy)}>
              {BOARD_GROUP_OPTIONS.map(option => (
                <DropdownMenuRadioItem key={option.value} value={option.value}>{tr(option.label)}</DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      <div className="design-toolbar-actions">
        <Tooltip><TooltipTrigger asChild><Button variant="outline" className="design-toolbar-button design-toolbar-icon" disabled={layout !== "list"} aria-label={allExpanded ? tr("Collapse all tasks") : tr("Expand all tasks")} onClick={onToggleExpanded}><ListTree aria-hidden /></Button></TooltipTrigger><TooltipContent>{allExpanded ? tr("Collapse all tasks") : tr("Expand all tasks")}</TooltipContent></Tooltip>
        <div className="design-toolbar-filter"><IssueFiltersPopover {...filters} presentation="refreshed" buttonVariant="outline" iconOnly enableExternalObjectFilters={false} /></div>
        <Button className="design-toolbar-button design-new-task" onClick={onNewTask}><CirclePlus aria-hidden />{tr("New task")}</Button>
      </div>
    </div>
  );
}
