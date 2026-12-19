import { tr } from "@/i18n";
import { useQueryView } from "@/components/QueryView";
import { useMemo, useState } from "react";
import { useCoordinatorChatTaskHandoffs } from "./CoordinatorChatTaskHandoffs";
import { CoordinatorCreatedTaskLink } from "./CoordinatorTaskCommitment";
import { ToolbarSearch } from "@/components/ToolbarSearch";
import { NativeSelect } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

/** The task list is source-conversation scoped, independent of reassignment. */
export function CoordinatorConversationTasksPanel({ conversationIssueId }: { conversationIssueId: string }) {
  const tasks = useCoordinatorChatTaskHandoffs(conversationIssueId);
  const tasksView = useQueryView(tasks);
  const waiting = ["loading", "reconnecting"].includes(tasksView.kind);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return tasks.handoffs.filter(task => (!status || task.status === status) && (!needle || `${task.identifier ?? ""} ${task.title}`.toLocaleLowerCase().includes(needle)))
      .sort((a, b) => sort === "title" ? a.title.localeCompare(b.title) : (sort === "oldest" ? 1 : -1) * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()));
  }, [tasks.handoffs, query, status, sort]);
  return <section className="space-y-4" aria-label={tr("Tasks from this conversation")}>
    <div className="space-y-1"><h2 className="text-lg font-medium">{tr("Tasks")}</h2><p className="text-sm text-muted-foreground">{tr("Created from this conversation.")}</p></div>
    <ToolbarSearch query={query} onQueryChange={setQuery} label={tr("Search conversation tasks")} placeholder={tr("Search tasks or IDs…")} />
    <div className="flex flex-wrap gap-2">
      <NativeSelect value={status} onChange={event => setStatus(event.target.value)} aria-label={tr("Filter conversation tasks by status")} className="w-auto"><option value="">{tr("All statuses")}</option><option value="todo">{tr("Ready to start")}</option><option value="in_progress">{tr("In progress")}</option><option value="in_review">{tr("Needs review")}</option><option value="blocked">{tr("Blocked")}</option><option value="done">{tr("Done")}</option><option value="cancelled">{tr("Cancelled")}</option></NativeSelect>
      <NativeSelect value={sort} onChange={event => setSort(event.target.value)} aria-label={tr("Sort conversation tasks")} className="w-auto"><option value="newest">{tr("Newest first")}</option><option value="oldest">{tr("Oldest first")}</option><option value="title">{tr("Title")}</option></NativeSelect>
    </div>
    {waiting && <p role="status" className="text-sm text-muted-foreground">{tr("Loading tasks…")}</p>}
    {(tasksView.kind === "error") && <div role="alert" className="space-y-2"><p className="text-sm">{tr("Tasks couldn’t load.")}</p><Button variant="outline" onClick={() => void tasks.refetch()}>{tr("Retry")}</Button></div>}
    <div className="space-y-3">{visible.map(task => <div key={task.id} className="overflow-hidden rounded-xl border border-border bg-card"><CoordinatorCreatedTaskLink task={task} /></div>)}</div>
    {!waiting && !(tasksView.kind === "error") && !visible.length && <p className="py-4 text-sm text-muted-foreground">{query || status ? tr("No loaded tasks match these filters.") : tr("Tasks created from this conversation will appear here.")}</p>}
    {tasks.hasNextPage && <Button variant="outline" disabled={tasks.isFetchingNextPage} onClick={() => void tasks.fetchNextPage()}>{tasks.isFetchingNextPage ? tr("Loading…") : tr("Load more tasks")}</Button>}
  </section>;
}
