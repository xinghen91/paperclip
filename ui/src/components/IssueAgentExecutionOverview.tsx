import { tr } from "@/i18n";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import type { Agent, Issue } from "@paperclipai/shared";
import {
  Bot,
  ChevronDown,
  ChevronRight,
  Clock3,
  FileText,
  Filter,
  ListTree,
  MessageSquareText,
  Paperclip,
  PlayCircle,
  RefreshCw,
  TerminalSquare,
  Workflow,
} from "lucide-react";
import { activityApi, type RunForIssue } from "@/api/activity";
import { heartbeatsApi } from "@/api/heartbeats";
import { issuesApi } from "@/api/issues";
import { AgentAvatar } from "@/components/AgentAvatar";
import { StatusIcon } from "@/components/StatusIcon";
import { Button } from "@/components/ui/button";
import { Link } from "@/lib/router";
import { formatIssueActivityAction } from "@/lib/activity-format";
import { createIssueDetailPath } from "@/lib/issueDetailBreadcrumb";
import { taskStatusIconProps, taskStatusLabel } from "@/lib/task-status-presentation";
import { cn, formatDateTime, relativeTime } from "@/lib/utils";

type ExecutionFilter = "all" | "running" | "done" | "failed";

type ChildExecutionData = {
  comments: Awaited<ReturnType<typeof issuesApi.listComments>>;
  attachments: Awaited<ReturnType<typeof issuesApi.listAttachments>>;
  products: Awaited<ReturnType<typeof issuesApi.listWorkProducts>>;
  activity: Awaited<ReturnType<typeof activityApi.forIssue>>;
  runs: RunForIssue[];
};

type TimelineEntry = {
  id: string;
  at: string;
  childId: string;
  childLabel: string;
  kind: "comment" | "activity" | "run" | "product" | "attachment";
  title: string;
  body?: string | null;
  status?: string | null;
  href?: string | null;
};

const EMPTY_CHILDREN: Issue[] = [];
const EMPTY_RUNS: RunForIssue[] = [];

function iso(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function sortByNewest<T>(items: T[], getTime: (item: T) => string | Date | null | undefined) {
  return [...items].sort((left, right) => {
    const a = new Date(getTime(left) ?? 0).getTime();
    const b = new Date(getTime(right) ?? 0).getTime();
    return b - a;
  });
}

function childLabel(issue: Issue): string {
  return issue.identifier ?? issue.id.slice(0, 8).toUpperCase();
}

function agentDisplayName(agent: Agent | undefined, id: string | null | undefined): string {
  if (agent?.name) return agent.name;
  return id ? id.slice(0, 8) : tr("未分配智能体");
}

function runStatusLabel(status: string): string {
  if (status === "running") return tr("执行中");
  if (status === "queued") return tr("排队中");
  if (status === "succeeded" || status === "completed") return tr("已成功");
  if (status === "failed") return tr("执行失败");
  if (status === "cancelled") return tr("已取消");
  if (status === "timed_out") return tr("执行超时");
  return status;
}

function runStatusClass(status: string): string {
  if (status === "running" || status === "queued") {
    return "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300";
  }
  if (status === "succeeded" || status === "completed") {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  }
  if (status === "failed" || status === "timed_out") {
    return "border-destructive/30 bg-destructive/10 text-destructive";
  }
  return "border-border bg-muted/50 text-muted-foreground";
}

function runFailed(run: RunForIssue) {
  return run.status === "failed" || run.status === "timed_out" || run.status === "cancelled";
}

function isRunningChild(data: ChildExecutionData | undefined) {
  return (data?.runs ?? []).some((run) => run.status === "running" || run.status === "queued");
}

async function listAllComments(issueId: string) {
  const comments: Awaited<ReturnType<typeof issuesApi.listComments>> = [];
  let after: string | undefined;
  // The comments endpoint returns at most 500 rows per request. Follow the
  // `after` cursor (newest first) until a short page proves we reached the
  // oldest comment, so the parent overview never hides older discussions.
  for (let page = 0; page < 200; page += 1) {
    const batch = await issuesApi.listComments(issueId, {
      order: "desc",
      limit: 500,
      ...(after ? { after } : {}),
    });
    comments.push(...batch);
    if (batch.length < 500) break;
    after = batch[batch.length - 1]?.id;
    if (!after) break;
  }
  return comments;
}

function buildTimeline(
  child: Issue,
  data: ChildExecutionData,
  agentMap: ReadonlyMap<string, Agent>,
): TimelineEntry[] {
  const label = childLabel(child);
  const entries: TimelineEntry[] = [];
  for (const comment of data.comments) {
    entries.push({
      id: `comment:${comment.id}`,
      at: iso(comment.createdAt) ?? new Date(0).toISOString(),
      childId: child.id,
      childLabel: label,
      kind: "comment",
      title: tr("评论"),
      body: comment.body,
      status: comment.authorType,
    });
  }
  for (const event of data.activity) {
    entries.push({
      id: `activity:${event.id}`,
      at: iso(event.createdAt) ?? new Date(0).toISOString(),
      childId: child.id,
      childLabel: label,
      kind: "activity",
      title: formatIssueActivityAction(event.action, event.details, {
        agentMap: new Map(agentMap),
      }),
      body: event.action,
      status: event.action,
    });
  }
  for (const run of data.runs) {
    entries.push({
      id: `run:${run.runId}:start`,
      at: iso(run.startedAt ?? run.createdAt) ?? new Date(0).toISOString(),
      childId: child.id,
      childLabel: label,
      kind: "run",
      title: `${tr("运行开始")} · ${runStatusLabel(run.status)}`,
      body: run.error ?? null,
      status: run.status,
      href: `/agents/${run.agentId}/runs/${run.runId}`,
    });
    if (run.finishedAt) {
      entries.push({
        id: `run:${run.runId}:finish`,
        at: iso(run.finishedAt) ?? new Date(0).toISOString(),
        childId: child.id,
        childLabel: label,
        kind: "run",
        title: `${tr("运行结束")} · ${runStatusLabel(run.status)}`,
        body: run.error ?? null,
        status: run.status,
        href: `/agents/${run.agentId}/runs/${run.runId}`,
      });
    }
  }
  for (const product of data.products) {
    entries.push({
      id: `product:${product.id}`,
      at: iso(product.createdAt) ?? new Date(0).toISOString(),
      childId: child.id,
      childLabel: label,
      kind: "product",
      title: product.title,
      body: product.summary,
      status: `${product.type} · ${product.status}`,
      href: product.url,
    });
  }
  for (const attachment of data.attachments) {
    entries.push({
      id: `attachment:${attachment.id}`,
      at: iso(attachment.createdAt) ?? new Date(0).toISOString(),
      childId: child.id,
      childLabel: label,
      kind: "attachment",
      title: attachment.originalFilename ?? tr("附件"),
      status: `${attachment.contentType} · ${Math.max(1, Math.round(attachment.byteSize / 1024))} KB`,
      href: attachment.openPath ?? attachment.downloadPath ?? attachment.contentPath,
    });
  }
  return sortByNewest(entries, (entry) => entry.at);
}

type RunLogPage = {
  content: string;
  nextOffset?: number;
};

function RunLogPanel({ runId, active = false }: { runId: string; active?: boolean }) {
  // 256KB matches the standard run log viewer. `loadAllPages` follows the
  // server's nextOffset until the entire persisted log is in memory; the
  // button exposes that explicitly so long logs never look complete when
  // only the first page was read.
  const [content, setContent] = useState("");
  const [nextOffset, setNextOffset] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [loadingAll, setLoadingAll] = useState(false);
  const [error, setError] = useState(false);
  const loadedAllRef = useRef(false);

  const readFirstPage = async () => {
    setLoading(true);
    setError(false);
    try {
      const page: RunLogPage = await heartbeatsApi.log(runId, 0, 256_000);
      setContent(page.content ?? "");
      setNextOffset(page.nextOffset);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  const loadAllPages = async () => {
    if (loading || loadingAll) return;
    setLoadingAll(true);
    setError(false);
    try {
      let offset = nextOffset;
      // The first page is already in state. Keep collecting until the server
      // reports EOF (undefined nextOffset) or the guard stops a broken cursor.
      let guard = 0;
      while (offset !== undefined && guard < 400) {
        const page: RunLogPage = await heartbeatsApi.log(runId, offset, 256_000);
        setContent((current) => current + (page.content ?? ""));
        offset = page.nextOffset;
        setNextOffset(offset);
        guard += 1;
      }
      loadedAllRef.current = true;
    } catch {
      setError(true);
    } finally {
      setLoadingAll(false);
    }
  };

  // Read the first page when the panel mounts. Long logs stay opt-in for the
  // remaining pages so an expanded card with many runs stays responsive.
  useEffect(() => {
    loadedAllRef.current = false;
    void readFirstPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId]);

  // While a run is active, poll only the first page. Once the user has
  // explicitly loaded the complete log, polling would overwrite the full
  // buffer with a partial page, so auto-refresh stops for that run.
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      if (loadedAllRef.current || document.hidden) return;
      void readFirstPage();
    }, 4000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, runId]);

  const visibleContent = content.trim();
  return (
    <div className="rounded-md border bg-muted/30">
      <div className="flex items-center justify-between gap-2 border-b px-2.5 py-1.5 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <TerminalSquare className="size-3.5" aria-hidden />
          {tr("运行日志")}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 px-1.5 text-xs"
          onClick={() => void readFirstPage()}
        >
          <RefreshCw className={cn("mr-1 size-3", (loading || loadingAll) && "animate-spin")} aria-hidden />
          {tr("刷新")}
        </Button>
      </div>
      {error && !visibleContent ? (
        <p className="px-2.5 py-2 text-xs text-destructive">{tr("日志暂不可用")}</p>
      ) : loading && !visibleContent ? (
        <p className="px-2.5 py-2 text-xs text-muted-foreground">{tr("正在加载日志…")}</p>
      ) : visibleContent ? (
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words px-2.5 py-2 font-mono text-[11px] leading-5 text-muted-foreground">
          {visibleContent}
        </pre>
      ) : (
        <p className="px-2.5 py-2 text-xs text-muted-foreground">{tr("暂无运行日志")}</p>
      )}
      {nextOffset !== undefined ? (
        <div className="flex items-center justify-between gap-2 border-t px-2.5 py-1.5 text-[11px] text-muted-foreground">
          <span>{tr("日志尚未加载完整")}</span>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-1.5 text-xs"
            disabled={loadingAll}
            onClick={() => void loadAllPages()}
          >
            {loadingAll ? tr("正在加载全部日志…") : tr("加载全部日志")}
          </Button>
        </div>
      ) : error ? (
        <div className="border-t px-2.5 py-1.5 text-[11px] text-destructive">
          {tr("日志加载中断，已显示已读取部分")}
        </div>
      ) : null}
    </div>
  );
}

function ChildAgentCard({
  child,
  data,
  agentMap,
  expanded,
  onToggle,
}: {
  child: Issue;
  data: ChildExecutionData;
  agentMap: ReadonlyMap<string, Agent>;
  expanded: boolean;
  onToggle: () => void;
}) {
  const agent = child.assigneeAgentId ? agentMap.get(child.assigneeAgentId) : undefined;
  const runs = sortByNewest(data.runs, (run) => run.startedAt ?? run.createdAt);
  const latestRun = runs[0];
  const activeRun = runs.find((run) => run.status === "running" || run.status === "queued");
  const lastActivity = sortByNewest(data.activity, (event) => event.createdAt)[0];
  const completedAt = latestRun?.finishedAt ? iso(latestRun.finishedAt) : null;
  const detailHref = createIssueDetailPath(child.identifier ?? child.id);
  const timeline = buildTimeline(child, data, agentMap);

  return (
    <div className="rounded-lg border bg-background">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        className="flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left outline-none transition-colors hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring"
      >
        {expanded ? (
          <ChevronDown className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />
        ) : (
          <ChevronRight className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />
        )}
        <AgentAvatar agent={agent ?? undefined} size={32} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-medium">
              {agentDisplayName(agent, child.assigneeAgentId)}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">{childLabel(child)}</span>
            <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]">
              <StatusIcon {...taskStatusIconProps(child)} size="sm" />
              {taskStatusLabel(child.status)}
            </span>
            {activeRun ? (
              <span className={cn("rounded-full border px-2 py-0.5 text-[11px]", runStatusClass(activeRun.status))}>
                {runStatusLabel(activeRun.status)}
              </span>
            ) : null}
          </div>
          <p className="mt-1 line-clamp-2 text-sm text-foreground">{child.title}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span>{tr("运行")} {runs.length}</span>
            <span>{tr("评论")} {data.comments.length}</span>
            <span>{tr("产物")} {data.products.length + data.attachments.length}</span>
            {lastActivity ? <span>{tr("最近活动")} {relativeTime(lastActivity.createdAt)}</span> : null}
            {completedAt && !activeRun ? <span>{tr("完成于")} {formatDateTime(completedAt)}</span> : null}
          </div>
        </div>
      </button>

      {expanded ? (
        <div className="space-y-3 border-t px-3 pb-3 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              {tr("子智能体完整执行记录")}
            </span>
            <Button variant="outline" size="sm" asChild>
              <Link to={detailHref}>{tr("打开子任务")}</Link>
            </Button>
          </div>

          <section>
            <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-medium">
              <PlayCircle className="size-3.5" aria-hidden /> {tr("运行与日志")}
            </h4>
            {runs.length === 0 ? (
              <p className="text-xs text-muted-foreground">{tr("暂无运行记录")}</p>
            ) : (
              <div className="space-y-2">
                {runs.map((run) => (
                  <div key={run.runId} className="rounded-md border">
                    <div className="flex flex-wrap items-center gap-2 px-2.5 py-2 text-xs">
                      <span className={cn("rounded-full border px-2 py-0.5 text-[11px]", runStatusClass(run.status))}>
                        {runStatusLabel(run.status)}
                      </span>
                      <span className="text-muted-foreground">
                        {run.startedAt ? formatDateTime(run.startedAt) : tr("尚未开始")}
                      </span>
                      {run.finishedAt ? (
                        <span className="text-muted-foreground">→ {formatDateTime(run.finishedAt)}</span>
                      ) : null}
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {run.runId.slice(0, 8)}
                      </span>
                      <Link
                        to={`/agents/${run.agentId}/runs/${run.runId}`}
                        className="ml-auto text-primary underline underline-offset-2"
                      >
                        {tr("运行详情")}
                      </Link>
                    </div>
                    {run.error ? (
                      <p className="border-t px-2.5 py-1.5 text-xs text-destructive">{run.error}</p>
                    ) : null}
                    <div className="border-t p-2">
                      <RunLogPanel
                        runId={run.runId}
                        active={run.status === "running" || run.status === "queued"}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-medium">
              <MessageSquareText className="size-3.5" aria-hidden /> {tr("评论")} ({data.comments.length})
            </h4>
            {data.comments.length === 0 ? (
              <p className="text-xs text-muted-foreground">{tr("暂无评论")}</p>
            ) : (
              <div className="space-y-2">
                {sortByNewest(data.comments, (comment) => comment.createdAt).map((comment) => (
                  <div key={comment.id} className="rounded-md border bg-muted/20 px-2.5 py-2">
                    <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                      <span>
                        {comment.authorType === "agent"
                          ? agentDisplayName(comment.authorAgentId ? agentMap.get(comment.authorAgentId) : undefined, comment.authorAgentId)
                          : tr("成员")}
                      </span>
                      <span>{formatDateTime(comment.createdAt)}</span>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-xs leading-5">{comment.body}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-medium">
              <Workflow className="size-3.5" aria-hidden /> {tr("活动")} ({data.activity.length})
            </h4>
            {data.activity.length === 0 ? (
              <p className="text-xs text-muted-foreground">{tr("暂无活动")}</p>
            ) : (
              <ul className="space-y-1 text-xs">
                {sortByNewest(data.activity, (event) => event.createdAt).map((event) => (
                  <li key={event.id} className="flex gap-2">
                    <span className="mt-0.5 text-muted-foreground">
                      {relativeTime(event.createdAt)}
                    </span>
                    <span>
                      {formatIssueActivityAction(event.action, event.details, {
                        agentMap: new Map(agentMap),
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-medium">
              <FileText className="size-3.5" aria-hidden /> {tr("产物与附件")}
            </h4>
            {data.products.length + data.attachments.length === 0 ? (
              <p className="text-xs text-muted-foreground">{tr("暂无产物")}</p>
            ) : (
              <ul className="space-y-1.5">
                {data.products.map((product) => (
                  <li key={product.id} className="flex items-start gap-2 text-xs">
                    <FileText className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                    <div className="min-w-0 flex-1">
                      {product.url ? (
                        <a
                          href={product.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block min-w-0 break-words text-primary underline"
                        >
                          {product.title}
                        </a>
                      ) : (
                        <span className="block min-w-0 break-words">{product.title}</span>
                      )}
                      {product.summary ? (
                        <p className="mt-0.5 whitespace-pre-wrap break-words text-[11px] text-muted-foreground">
                          {product.summary}
                        </p>
                      ) : null}
                    </div>
                    <span className="shrink-0 text-muted-foreground">
                      {product.type} · {product.status}
                    </span>
                  </li>
                ))}
                {data.attachments.map((attachment) => (
                  <li key={attachment.id} className="flex items-start gap-2 text-xs">
                    <Paperclip className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                    <a
                      href={attachment.openPath ?? attachment.downloadPath ?? attachment.contentPath}
                      target="_blank"
                      rel="noreferrer"
                      className="min-w-0 flex-1 break-words text-primary underline"
                    >
                      {attachment.originalFilename ?? tr("附件")}
                    </a>
                    <span className="shrink-0 text-muted-foreground">
                      {attachment.contentType} · {Math.max(1, Math.round(attachment.byteSize / 1024))} KB
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="text-[11px] text-muted-foreground">
            {tr("共")} {timeline.length} {tr("条执行记录，按时间倒序")}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function IssueAgentExecutionOverview({
  issueId,
  childIssues,
  agents,
  hasLiveRuns = false,
}: {
  issueId: string;
  childIssues: Issue[];
  agents?: Agent[] | ReadonlyMap<string, Agent>;
  hasLiveRuns?: boolean;
}) {
  const [filter, setFilter] = useState<ExecutionFilter>("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const directChildren = useMemo(
    () => sortByNewest(
      (childIssues ?? EMPTY_CHILDREN).filter((child) => child.id !== issueId),
      (child) => child.createdAt,
    ),
    [childIssues, issueId],
  );
  const agentMap = useMemo<ReadonlyMap<string, Agent>>(
    () => {
      if (Array.isArray(agents)) {
        return new Map(agents.map((agent) => [agent.id, agent]));
      }
      return agents ?? new Map<string, Agent>();
    },
    [agents],
  );

  const results = useQueries({
    queries: directChildren.map((child) => ({
      queryKey: ["issues", "execution-overview", child.id],
      queryFn: async (): Promise<ChildExecutionData> => {
        const [comments, attachments, products, activity, runs] = await Promise.all([
          listAllComments(child.id),
          issuesApi.listAttachments(child.id),
          issuesApi.listWorkProducts(child.id),
          activityApi.forIssue(child.id),
          activityApi.runsForIssue(child.id),
        ]);
        return { comments, attachments, products, activity, runs };
      },
      refetchInterval: (query: { state: { data?: ChildExecutionData } }) => {
        const data = query.state.data;
        const active = data && isRunningChild(data);
        const childTerminal =
          child.status === "done" || child.status === "cancelled";
        return active || hasLiveRuns || !childTerminal ? 4000 : false;
      },
      placeholderData: (previous: ChildExecutionData | undefined) => previous,
    })),
  });

  const childData = useMemo(() => {
    const map = new Map<string, ChildExecutionData>();
    directChildren.forEach((child, index) => {
      const data = results[index]?.data;
      if (data) map.set(child.id, data);
    });
    return map;
  }, [directChildren, results]);

  const summary = useMemo(() => {
    let running = 0;
    let done = 0;
    let failed = 0;
    let pending = 0;
    for (const child of directChildren) {
      const data = childData.get(child.id);
      if (data && isRunningChild(data)) running += 1;
      else if (child.status === "done") done += 1;
      else if (child.status === "cancelled" || (data?.runs ?? []).some(runFailed)) failed += 1;
      else pending += 1;
    }
    return { running, done, failed, pending, total: directChildren.length };
  }, [childData, directChildren]);

  const visibleChildren = useMemo(() => {
    return directChildren.filter((child) => {
      const data = childData.get(child.id);
      if (filter === "all") return true;
      if (filter === "running") return Boolean(data && isRunningChild(data));
      if (filter === "done") return child.status === "done" && !(data && isRunningChild(data));
      return child.status === "cancelled" || Boolean((data?.runs ?? []).some(runFailed));
    });
  }, [childData, directChildren, filter]);

  const aggregateTimeline = useMemo(() => {
    return sortByNewest(
      directChildren.flatMap((child) => {
        const data = childData.get(child.id);
        return data ? buildTimeline(child, data, agentMap) : [];
      }),
      (entry) => entry.at,
    );
  }, [agentMap, childData, directChildren]);

  const toggle = (id: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (directChildren.length === 0) return null;

  const filterButton = (value: ExecutionFilter, label: string, count: number) => (
    <button
      key={value}
      type="button"
      aria-pressed={filter === value}
      onClick={() => setFilter(value)}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors",
        filter === value
          ? "border-foreground/50 bg-accent text-foreground"
          : "border-border text-muted-foreground hover:bg-accent/50",
      )}
    >
      {label}
      <span className="tabular-nums opacity-70">{count}</span>
    </button>
  );

  return (
    <section className="space-y-3 rounded-lg border bg-card p-3" aria-label={tr("子智能体执行总览")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Bot className="size-4" aria-hidden />
            {tr("子智能体执行总览")}
            {(hasLiveRuns || summary.running > 0) ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-normal text-sky-700 dark:text-sky-300">
                <span className="size-1.5 animate-pulse rounded-full bg-sky-500" aria-hidden />
                {tr("实时更新")}
              </span>
            ) : null}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {tr("父任务直接聚合所有委派子任务的运行、日志、评论、活动与产物。")}
          </p>
        </div>
        <Link
          to={createIssueDetailPath(issueId)}
          className="text-xs text-muted-foreground underline-offset-2 hover:underline"
        >
          {tr("当前父任务")}
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="status" aria-live="polite">
        {[
          { label: tr("子任务"), value: summary.total, tone: "" },
          { label: tr("运行中"), value: summary.running, tone: "text-sky-700 dark:text-sky-300" },
          { label: tr("已完成"), value: summary.done, tone: "text-emerald-700 dark:text-emerald-300" },
          { label: tr("失败/取消"), value: summary.failed, tone: "text-destructive" },
          { label: tr("待处理"), value: summary.pending, tone: "text-amber-700 dark:text-amber-300" },
        ].map((item) => (
          <div key={item.label} className="rounded-md border bg-background px-2.5 py-2">
            <p className="text-[11px] text-muted-foreground">{item.label}</p>
            <p className={cn("mt-0.5 text-lg font-semibold tabular-nums", item.tone)}>{item.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Filter className="size-3.5" aria-hidden /> {tr("筛选")}
        </span>
        {filterButton("all", tr("全部"), summary.total)}
        {filterButton("running", tr("运行中"), summary.running)}
        {filterButton("done", tr("已完成"), summary.done)}
        {filterButton("failed", tr("失败"), summary.failed)}
      </div>

      <div className="space-y-2">
        {visibleChildren.length === 0 ? (
          <p className="rounded-md border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
            {tr("当前筛选条件下没有子任务")}
          </p>
        ) : visibleChildren.map((child) => {
          const data: ChildExecutionData =
            childData.get(child.id) ?? {
              comments: [],
              attachments: [],
              products: [],
              activity: [],
              runs: EMPTY_RUNS,
            };
          return (
            <ChildAgentCard
              key={child.id}
              child={child}
              data={data}
              agentMap={agentMap}
              expanded={expanded.has(child.id)}
              onToggle={() => toggle(child.id)}
            />
          );
        })}
      </div>

      {aggregateTimeline.length > 0 ? (
        <details className="rounded-md border bg-background px-3 py-2">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-medium">
            <ListTree className="size-3.5" aria-hidden />
            {tr("全部子智能体统一时间线")}
            <span className="text-muted-foreground">({aggregateTimeline.length})</span>
            <ChevronDown className="ml-auto size-3.5 text-muted-foreground" aria-hidden />
          </summary>
          <ol className="mt-2 space-y-1.5 border-t pt-2">
            {aggregateTimeline.map((entry) => (
              <li key={entry.id} className="flex items-start gap-2 text-[11px]">
                <Clock3 className="mt-0.5 size-3 shrink-0 text-muted-foreground" aria-hidden />
                <span className="shrink-0 font-mono text-muted-foreground">{entry.childLabel}</span>
                <span
                  className="shrink-0 text-muted-foreground"
                  title={formatDateTime(entry.at)}
                >
                  {relativeTime(entry.at)}
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="break-words font-medium text-foreground">
                      {entry.kind === "comment"
                        ? tr("评论")
                        : entry.kind === "product"
                          ? `${tr("产物")} ${entry.title}`
                          : entry.kind === "attachment"
                            ? `${tr("附件")} ${entry.title}`
                            : entry.title}
                    </span>
                    {entry.status ? (
                      <span className="rounded-full border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                        {entry.status}
                      </span>
                    ) : null}
                    {entry.href ? (
                      <Link
                        to={entry.href}
                        className="text-primary underline underline-offset-2"
                      >
                        {tr("查看详情")}
                      </Link>
                    ) : null}
                  </div>
                  {entry.body ? (
                    <p className="whitespace-pre-wrap break-words leading-5 text-muted-foreground">
                      {entry.body}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </section>
  );
}
