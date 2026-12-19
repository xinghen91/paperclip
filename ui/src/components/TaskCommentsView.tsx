import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import type { Issue, IssueAttachment, IssueComment, IssueDocumentSummary } from "@paperclipai/shared";
import { activityApi, type RunForIssue } from "@/api/activity";
import { agentsApi } from "@/api/agents";
import { authApi } from "@/api/auth";
import { issuesApi } from "@/api/issues";
import { MarkdownBody } from "@/components/MarkdownBody";
import { StatusIcon } from "@/components/StatusIcon";
import { Button } from "@/components/ui/button";
import { tr } from "@/i18n";
import { queryKeys } from "@/lib/queryKeys";
import { Link } from "@/lib/router";
import { taskStatusIconProps } from "@/lib/task-status-presentation";
import { cn } from "@/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ArrowUpRight,
  Copy,
  FileText,
  ListChecks,
  MessageSquare,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Upload,
} from "lucide-react";

type TaskViewMode = "comments" | "conversation";
type TaskTab = "comments" | "subtasks" | "activity";

const MODE_KEY = "paperclip.taskView.mode";
const TAB_KEY_PREFIX = "paperclip.taskView.tab.";
const DRAFT_KEY_PREFIX = "paperclip.taskView.commentDraft.";

const STATUS_LABELS: Record<string, string> = {
  backlog: "待办",
  todo: "待处理",
  in_progress: "进行中",
  in_review: "待审核",
  done: "已完成",
  cancelled: "已取消",
  blocked: "已阻塞",
  monitoring: "监控中",
  idle: "空闲",
};

const PRIORITY_LABELS: Record<string, string> = {
  critical: "紧急",
  high: "高",
  medium: "中",
  low: "低",
};

const RUN_LABELS: Record<string, string> = {
  succeeded: "已完成",
  failed: "失败",
  cancelled: "已取消",
  running: "运行中",
  queued: "排队中",
  timeout: "超时",
  interrupted: "已中断",
};

const ACTIVITY_LABELS: Record<string, string> = {
  "issue.created": "创建了任务",
  "issue.updated": "更新了任务",
  "issue.comment_added": "发表了评论",
  "issue.document_created": "新建了文档",
  "issue.document_updated": "更新了文档",
  "issue.attachment_added": "添加了附件",
  "issue.work_product_created": "产出交付物",
  "issue.continued_automatically": "自动继续执行",
  "issue.recovery_action_resolved": "处理了恢复操作",
  "issue.blockers_updated": "更新了阻塞关系",
  "issue.blockers_resolved_wake_emitted": "解除阻塞并唤醒负责人",
  "issue.checked_out": "认领了任务",
  "issue.released": "释放了任务",
};

const IGNORED_ACTIVITY = new Set(["issue.read_marked", "issue.read_unmarked"]);

function readStorage(key: string, fallback = ""): string {
  try {
    return window.localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    if (value) window.localStorage.setItem(key, value);
    else window.localStorage.removeItem(key);
  } catch {
    // Private browsing may block storage. The current page still keeps state.
  }
}

function formatDateTime(value: string | Date | null | undefined, withSeconds = false): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      ...(withSeconds ? { second: "2-digit" } : {}),
      hour12: false,
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

function formatRelative(value: string | Date | null | undefined): string {
  if (!value) return "";
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return "";
  const diff = Date.now() - time;
  if (diff >= 0 && diff < 60_000) return "刚刚";
  if (diff >= 0 && diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff >= 0 && diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`;
  return formatDateTime(value);
}

function formatDuration(startValue: string | Date | null | undefined, endValue: string | Date | null | undefined): string {
  if (!startValue || !endValue) return "";
  const start = new Date(startValue).getTime();
  const end = new Date(endValue).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return "";
  const totalSeconds = Math.round((end - start) / 1000);
  if (totalSeconds < 60) return `${totalSeconds} 秒`;
  const minutes = Math.floor(totalSeconds / 60);
  if (minutes < 60) return `${minutes} 分 ${totalSeconds % 60} 秒`;
  return `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分`;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(1).replace(/\.0$/, "")} ${units[unit]}`;
}

function initials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  const parts = trimmed.split(/\s+/);
  if (parts.length > 1) return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
  return [...trimmed].slice(0, 2).join("").toUpperCase();
}

function Avatar({ name, kind }: { name: string; kind: "agent" | "user" | "system" }) {
  return (
    <span
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-md text-xs font-semibold",
        kind === "agent" ? "bg-info-surface text-info" : kind === "system" ? "bg-muted text-muted-foreground" : "bg-accent text-accent-foreground",
      )}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

function StatusPill({ status, className }: { status: string; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 text-xs font-medium text-foreground", className)}>
      <StatusIcon {...taskStatusIconProps({ status } as Issue)} className="size-3.5" />
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

function PriorityPill({ priority }: { priority: string }) {
  return <span className="inline-flex h-5 items-center rounded-sm bg-muted px-2 text-xs font-medium text-muted-foreground">{PRIORITY_LABELS[priority] ?? priority}</span>;
}

function EmptyState({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-lg border border-dashed border-border bg-card px-4 py-8 text-center text-muted-foreground">
      <div className="text-sm font-semibold text-foreground">{title}</div>
      <div className="text-xs">{hint}</div>
    </div>
  );
}

function SkeletonLines({ count = 3 }: { count?: number }) {
  return <div className="flex flex-col gap-2 py-2" aria-hidden="true">{Array.from({ length: count }, (_, index) => <div key={index} className="h-3 rounded-sm bg-muted" style={{ width: `${100 - index * 16}%` }} />)}</div>;
}

export interface TaskCommentsViewProps {
  issue: Issue;
  onTitleChange: (title: string) => Promise<unknown>;
  onDescriptionChange: (description: string) => Promise<unknown>;
  className?: string;
}

/** Native React implementation of the task detail "comments" presentation.
 * It uses Paperclip's React Query cache, API modules and design tokens. */
export function TaskCommentsView({ issue, onTitleChange, onDescriptionChange, className }: TaskCommentsViewProps) {
  const queryClient = useQueryClient();
  const issueRef = issue.identifier || issue.id;
  const taskKey = issue.identifier || issue.id;
  const [tab, setTab] = useState<TaskTab>(() => {
    const saved = readStorage(TAB_KEY_PREFIX + taskKey, "comments");
    return saved === "subtasks" || saved === "activity" ? saved : "comments";
  });
  const [titleEditing, setTitleEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(issue.title ?? "");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [titleSaving, setTitleSaving] = useState(false);
  const [descriptionEditing, setDescriptionEditing] = useState(false);
  const [descriptionDraft, setDescriptionDraft] = useState(issue.description ?? "");
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const [descriptionSaving, setDescriptionSaving] = useState(false);
  const [descriptionOpen, setDescriptionOpen] = useState(true);
  const [draft, setDraft] = useState(() => readStorage(DRAFT_KEY_PREFIX + taskKey));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pendingAttachments, setPendingAttachments] = useState<IssueAttachment[]>([]);
  const [previewAttachment, setPreviewAttachment] = useState<IssueAttachment | null>(null);
  const [attachmentGroupOpen, setAttachmentGroupOpen] = useState(true);
  const [documentGroupOpen, setDocumentGroupOpen] = useState(true);
  const [openDocuments, setOpenDocuments] = useState<Set<string>>(new Set());
  const [documentEditor, setDocumentEditor] = useState<{ key: string; title: string; body: string; baseRevisionId: string | null; mode: "new" | "edit" } | null>(null);
  const [documentError, setDocumentError] = useState<string | null>(null);
  const [documentSaving, setDocumentSaving] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const commentInputRef = useRef<HTMLTextAreaElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const descriptionInputRef = useRef<HTMLTextAreaElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const commentAttachmentInputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef<string | null>(null);

  useEffect(() => {
    setTitleDraft(issue.title ?? "");
    setDescriptionDraft(issue.description ?? "");
  }, [issue.id, issue.title, issue.description]);
  useEffect(() => {
    const saved = readStorage(TAB_KEY_PREFIX + taskKey, "comments");
    setTab(saved === "subtasks" || saved === "activity" ? saved : "comments");
    setDraft(readStorage(DRAFT_KEY_PREFIX + taskKey));
    setSubmitError(null);
    requestIdRef.current = null;
  }, [taskKey]);
  useEffect(() => {
    if (titleEditing) titleInputRef.current?.focus();
  }, [titleEditing]);
  useEffect(() => {
    if (descriptionEditing) descriptionInputRef.current?.focus();
  }, [descriptionEditing]);

  const detailQuery = useQuery({
    queryKey: queryKeys.issues.detail(issue.id),
    queryFn: () => issuesApi.get(issue.id),
    initialData: issue,
    staleTime: 15_000,
  });
  const liveIssue = detailQuery.data ?? issue;
  const commentsQuery = useQuery({
    queryKey: queryKeys.issues.comments(issueRef),
    queryFn: () => issuesApi.listComments(issueRef, { order: "asc", limit: 500 }),
    staleTime: 10_000,
  });
  const runsQuery = useQuery({
    queryKey: ["issues", "runs", issue.id] as const,
    queryFn: () => activityApi.runsForIssue(issue.id),
    staleTime: 10_000,
  });
  const activityQuery = useQuery({
    queryKey: ["issues", "activity", issue.id] as const,
    queryFn: () => activityApi.forIssue(issue.id),
    staleTime: 10_000,
  });
  const attachmentsQuery = useQuery({
    queryKey: queryKeys.issues.attachments(issue.id),
    queryFn: () => issuesApi.listAttachments(issue.id),
    staleTime: 10_000,
  });
  const documentsQuery = useQuery({
    queryKey: queryKeys.issues.documents(issue.id),
    queryFn: () => issuesApi.listDocuments(issue.id),
    staleTime: 10_000,
  });
  const subtasksQuery = useQuery({
    queryKey: ["issues", "subtasks", issue.id] as const,
    queryFn: () => issuesApi.list(issue.companyId, { descendantOf: issue.id, limit: 500, sortField: "id", sortDir: "asc" }),
    staleTime: 10_000,
  });
  const agentsQuery = useQuery({
    queryKey: queryKeys.agents.list(issue.companyId),
    queryFn: () => agentsApi.list(issue.companyId),
    staleTime: 60_000,
  });
  const profileQuery = useQuery({
    queryKey: ["auth", "profile"] as const,
    queryFn: () => authApi.getProfile(),
    staleTime: 5 * 60_000,
  });

  const agentMap = useMemo(() => new Map((agentsQuery.data ?? []).map((agent) => [agent.id, agent])), [agentsQuery.data]);
  const comments = useMemo(() => (commentsQuery.data ?? []).filter((comment) => !comment.deletedAt), [commentsQuery.data]);
  const runs = runsQuery.data ?? [];
  const activity = useMemo(() => (activityQuery.data ?? []).filter((item) => !IGNORED_ACTIVITY.has(item.action)), [activityQuery.data]);
  const attachments = attachmentsQuery.data ?? [];
  const documents = documentsQuery.data ?? [];
  const subtasks = useMemo(() => (subtasksQuery.data ?? []).filter((item) => item.parentId === issue.id).sort((left, right) => String(left.identifier ?? "").localeCompare(String(right.identifier ?? ""))), [subtasksQuery.data, issue.id]);
  const timeline = useMemo(() => [
    ...comments.map((comment) => ({ kind: "comment" as const, at: comment.createdAt, data: comment })),
    ...runs.map((run) => ({ kind: "run" as const, at: run.startedAt ?? run.createdAt, data: run })),
  ].sort((left, right) => String(left.at).localeCompare(String(right.at))), [comments, runs]);

  const selectTab = (next: TaskTab) => {
    setTab(next);
    writeStorage(TAB_KEY_PREFIX + taskKey, next);
  };

  const startTitleEditing = () => {
    setTitleDraft(liveIssue.title ?? "");
    setTitleError(null);
    setTitleEditing(true);
  };
  const saveTitle = async () => {
    if (titleSaving) return;
    const normalized = titleDraft.replace(/\s+/g, " ").trim();
    if (!normalized) {
      setTitleError("任务标题不能为空。");
      return;
    }
    if (normalized.length > 240) {
      setTitleError("任务标题不能超过 240 个字符。");
      return;
    }
    if (normalized === (liveIssue.title ?? "").trim()) {
      setTitleEditing(false);
      return;
    }
    setTitleSaving(true);
    setTitleError(null);
    try {
      await onTitleChange(normalized);
      setTitleEditing(false);
    } catch (error) {
      setTitleError(error instanceof Error ? error.message : "保存失败，请稍后重试。");
    } finally {
      setTitleSaving(false);
    }
  };
  const startDescriptionEditing = () => {
    setDescriptionDraft(liveIssue.description ?? "");
    setDescriptionError(null);
    setDescriptionOpen(true);
    setDescriptionEditing(true);
  };
  const saveDescription = async () => {
    if (descriptionSaving) return;
    const next = descriptionDraft.trim();
    if (!next) {
      setDescriptionError("任务描述不能为空；如需放弃修改请取消。");
      return;
    }
    if (next === (liveIssue.description ?? "").trim()) {
      setDescriptionEditing(false);
      return;
    }
    setDescriptionSaving(true);
    setDescriptionError(null);
    try {
      await onDescriptionChange(next);
      setDescriptionEditing(false);
    } catch (error) {
      setDescriptionError(error instanceof Error ? error.message : "保存失败，请稍后重试。");
    } finally {
      setDescriptionSaving(false);
    }
  };

  const submitComment = useCallback(async () => {
    const body = draft.trim();
    if (!body || submitting) {
      if (!body) commentInputRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    const requestId = requestIdRef.current ?? (typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
    requestIdRef.current = requestId;
    const reopen = ["done", "cancelled", "blocked"].includes(liveIssue.status) && Boolean(liveIssue.assigneeAgentId);
    const attachmentLines = pendingAttachments.map((attachment) => {
      const label = (attachment.originalFilename ?? "附件").replace(/[\[\]\\]/g, "\\$&");
      const isImage = (attachment.contentType ?? "").startsWith("image/");
      return `${isImage ? "!" : ""}[${label}](${attachment.contentPath || `/api/attachments/${attachment.id}/content`})`;
    }).join("\n");
    const fullBody = [body, attachmentLines].filter(Boolean).join("\n\n");
    try {
      await issuesApi.addComment(liveIssue.id, fullBody, reopen, undefined, pendingAttachments.map((item) => item.id), requestId);
      setDraft("");
      writeStorage(DRAFT_KEY_PREFIX + taskKey, "");
      setPendingAttachments([]);
      requestIdRef.current = null;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.issues.comments(issueRef) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.issues.detail(issue.id) }),
        queryClient.invalidateQueries({ queryKey: ["issues", "activity", issue.id] }),
      ]);
      commentInputRef.current?.focus();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "评论发送失败");
    } finally {
      setSubmitting(false);
    }
  }, [draft, submitting, liveIssue, pendingAttachments, queryClient, issueRef, taskKey]);

  const uploadCommentFiles = async (files: File[]) => {
    if (!files.length) return;
    setUploading(true);
    setUploadError(null);
    try {
      const uploaded: IssueAttachment[] = [];
      for (const file of files) {
        uploaded.push(await issuesApi.uploadAttachment(liveIssue.companyId, liveIssue.id, file));
      }
      setPendingAttachments((current) => [...current, ...uploaded]);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "上传失败");
    } finally {
      setUploading(false);
    }
  };
  const uploadIssueFiles = async (files: File[]) => {
    if (!files.length) return;
    setUploading(true);
    setUploadError(null);
    try {
      for (const file of files) {
        await issuesApi.uploadAttachment(liveIssue.companyId, liveIssue.id, file, null, { issueLevel: true });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.issues.attachments(issue.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.issues.detail(issue.id) }),
      ]);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "上传失败");
    } finally {
      setUploading(false);
    }
  };
  const removeAttachmentItem = async (attachment: IssueAttachment) => {
    try {
      await issuesApi.deleteAttachment(attachment.id);
      await queryClient.invalidateQueries({ queryKey: queryKeys.issues.attachments(issue.id) });
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "删除失败");
    }
  };

  const openDocumentEditor = (doc?: IssueDocumentSummary) => {
    setDocumentError(null);
    if (doc) {
      setDocumentEditor({ key: doc.key, title: doc.title ?? doc.key, body: "", baseRevisionId: doc.latestRevisionId ?? null, mode: "edit" });
      void issuesApi.getDocument(issue.id, doc.key).then((full) => setDocumentEditor((current) => current && current.key === doc.key ? { ...current, body: full.body ?? "" } : current)).catch((error) => setDocumentError(error instanceof Error ? error.message : "文档加载失败"));
    } else {
      setDocumentEditor({ key: "", title: "", body: "", baseRevisionId: null, mode: "new" });
    }
  };
  const saveDocument = async () => {
    if (!documentEditor || documentSaving) return;
    const key = documentEditor.key.trim().toLowerCase();
    const title = documentEditor.title.trim();
    const body = documentEditor.body;
    if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(key)) {
      setDocumentError("文档标识需为 1–64 位小写字母、数字、下划线或连字符，并以字母或数字开头。");
      return;
    }
    if (!title) {
      setDocumentError("请填写文档标题。");
      return;
    }
    if (!body.trim()) {
      setDocumentError("请填写文档正文。");
      return;
    }
    setDocumentSaving(true);
    setDocumentError(null);
    try {
      await issuesApi.upsertDocument(issue.id, key, { title, format: "markdown", body, baseRevisionId: documentEditor.mode === "edit" ? documentEditor.baseRevisionId : null });
      setDocumentEditor(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.issues.documents(issue.id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.issues.detail(issue.id) }),
      ]);
    } catch (error) {
      setDocumentError(error instanceof Error ? error.message : "保存文档失败");
    } finally {
      setDocumentSaving(false);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyFeedback(label);
      window.setTimeout(() => setCopyFeedback(null), 1600);
    } catch {
      setCopyFeedback(null);
    }
  };

  const commentCount = comments.length + runs.length;
  const description = (liveIssue.description ?? "").trim();
  const currentUserName = profileQuery.data?.name ?? profileQuery.data?.email ?? "当前用户";
  const reopenNotice = ["done", "cancelled", "blocked"].includes(liveIssue.status) && Boolean(liveIssue.assigneeAgentId);

  return (
    <div className={cn("flex min-h-0 w-full flex-col bg-background text-foreground", className)} data-testid="task-comments-view">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-5 md:px-6">
          <header className="flex min-w-0 flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <StatusPill status={liveIssue.status} />
              <PriorityPill priority={liveIssue.priority} />
              {liveIssue.identifier ? <span title="任务编号" className="font-mono text-xs font-medium text-muted-foreground">{liveIssue.identifier}</span> : null}
              {liveIssue.project?.name ? <span className="inline-flex min-w-0 max-w-72 items-center gap-1 truncate"><FileText className="size-3.5 shrink-0" />{liveIssue.project.name}</span> : null}
              {(liveIssue.labels ?? []).map((label) => <span key={label.id} className="inline-flex h-5 items-center gap-1 rounded-full border border-border px-2 text-xs text-foreground"><span className="size-1.5 rounded-full" style={{ background: label.color }} />{label.name}</span>)}
              <span className="ml-auto inline-flex items-center gap-1">
                <Button type="button" variant="ghost" size="icon-sm" aria-label="复制任务链接" title="复制任务链接" onClick={() => void copyText(window.location.href, "任务链接")}><Copy className="size-3.5" /></Button>
                {copyFeedback ? <span role="status" className="text-xs text-muted-foreground">已复制{copyFeedback}</span> : null}
              </span>
            </div>
            {titleEditing ? (
              <div className="flex min-w-0 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={titleInputRef}
                    aria-label="任务标题"
                    value={titleDraft}
                    maxLength={240}
                    disabled={titleSaving}
                    onChange={(event) => { setTitleDraft(event.target.value); setTitleError(null); }}
                    onKeyDown={(event: ReactKeyboardEvent<HTMLInputElement>) => {
                      if (event.nativeEvent.isComposing) return;
                      if (event.key === "Enter") { event.preventDefault(); void saveTitle(); }
                      if (event.key === "Escape") { event.preventDefault(); setTitleEditing(false); setTitleDraft(liveIssue.title ?? ""); setTitleError(null); }
                    }}
                    className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 text-2xl font-semibold tracking-title text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <Button type="button" size="sm" disabled={titleSaving} onClick={() => void saveTitle()}>{titleSaving ? "保存中…" : tr("Save")}</Button>
                  <Button type="button" size="sm" variant="ghost" disabled={titleSaving} onClick={() => { setTitleEditing(false); setTitleDraft(liveIssue.title ?? ""); setTitleError(null); }}>{tr("Cancel")}</Button>
                </div>
                {titleError ? <p role="alert" className="text-xs text-destructive">{titleError}</p> : null}
              </div>
            ) : (
              <div className="flex min-w-0 items-start gap-1.5">
                <h1
                  tabIndex={0}
                  title="点击编辑任务标题"
                  data-slot="task-detail-title"
                  onClick={startTitleEditing}
                  onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); startTitleEditing(); } }}
                  className="min-w-0 flex-1 cursor-text break-words rounded-md px-0.5 text-2xl font-semibold leading-tight tracking-title hover:bg-accent"
                >
                  {liveIssue.title || "（未命名任务）"}
                </h1>
                <Button type="button" variant="ghost" size="icon-sm" aria-label="编辑任务标题" title="编辑标题" onClick={startTitleEditing}><Pencil className="size-3.5" /></Button>
              </div>
            )}
          </header>

          {description || descriptionEditing ? (
            <section className="rounded-lg border border-border bg-card">
              <button type="button" className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium" aria-expanded={descriptionOpen} onClick={() => setDescriptionOpen((open) => !open)}>
                <ListChecks className="size-4 text-muted-foreground" />
                <span>任务描述</span>
                <span className="ml-auto text-xs font-normal text-muted-foreground">点击折叠或展开</span>
              </button>
              {descriptionOpen ? (
                <div className="border-t border-border px-3 py-3">
                  {descriptionEditing ? (
                    <div className="flex flex-col gap-2">
                      <textarea
                        ref={descriptionInputRef}
                        aria-label="任务描述"
                        value={descriptionDraft}
                        rows={10}
                        disabled={descriptionSaving}
                        onChange={(event) => { setDescriptionDraft(event.target.value); setDescriptionError(null); }}
                        onKeyDown={(event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
                          if (event.nativeEvent.isComposing) return;
                          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) { event.preventDefault(); void saveDescription(); }
                          if (event.key === "Escape") { event.preventDefault(); setDescriptionEditing(false); setDescriptionDraft(liveIssue.description ?? ""); setDescriptionError(null); }
                        }}
                        className="min-h-48 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center gap-2">
                          <span className="mr-auto text-xs text-muted-foreground">{tr("⌘/Ctrl + Enter 保存，Esc 取消")}</span>
                          <Button type="button" size="sm" disabled={descriptionSaving} onClick={() => void saveDescription()}>{descriptionSaving ? "保存中…" : tr("Save")}</Button>
                          <Button type="button" size="sm" variant="ghost" disabled={descriptionSaving} onClick={() => { setDescriptionEditing(false); setDescriptionDraft(liveIssue.description ?? ""); setDescriptionError(null); }}>{tr("Cancel")}</Button>
                        </div>
                        {descriptionError ? <p role="alert" className="text-xs text-destructive">{descriptionError}</p> : null}
                      </div>
                    </div>
                  ) : (
                    <div className="group/description relative cursor-text pr-10" title="点击编辑任务描述" onClick={(event) => { if ((event.target as HTMLElement).closest("a,button,input,textarea,select")) return; startDescriptionEditing(); }}>
                      <MarkdownBody className="text-sm leading-6">{description}</MarkdownBody>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label="编辑任务描述" title="编辑描述" className="absolute right-0 top-0" onClick={(event) => { event.stopPropagation(); startDescriptionEditing(); }}><Pencil className="size-3.5" /></Button>
                    </div>
                  )}
                </div>
              ) : null}
            </section>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              {liveIssue.assigneeAgentId ? <><Avatar name={agentMap.get(liveIssue.assigneeAgentId)?.name ?? `Agent ${liveIssue.assigneeAgentId.slice(0, 8)}`} kind="agent" /><span>负责人 {agentMap.get(liveIssue.assigneeAgentId)?.name ?? `Agent ${liveIssue.assigneeAgentId.slice(0, 8)}`}</span></> : "未分配负责人"}
            </span>
            <span className="ml-auto flex flex-wrap items-center gap-1.5">
              <input ref={attachmentInputRef} type="file" multiple className="hidden" onChange={(event) => { const files = Array.from(event.target.files ?? []); event.target.value = ""; void uploadIssueFiles(files); }} />
              <Button type="button" size="sm" variant="outline" disabled={uploading} onClick={() => attachmentInputRef.current?.click()}><Upload className="size-3.5" />{uploading ? "正在上传…" : "上传附件"}</Button>
              <Button type="button" size="sm" variant="outline" onClick={() => openDocumentEditor()}><Plus className="size-3.5" />新建文档</Button>
            </span>
          </div>

          <div role="tablist" aria-label="任务内容视图" className="flex items-center gap-1 border-b border-border pb-1.5">
            {([
              { id: "comments" as const, label: "评论", icon: MessageSquare, count: commentCount },
              { id: "subtasks" as const, label: "子任务", icon: ListChecks, count: subtasks.length },
              { id: "activity" as const, label: "活动", icon: Activity, count: activity.length },
            ]).map(({ id, label, icon: Icon, count }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => selectTab(id)}
                className={cn("inline-flex h-8 items-center gap-1.5 rounded-nav px-3 text-sm font-medium transition-colors", tab === id ? "bg-selected text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground")}
              >
                <Icon className="size-4" />{label}
                {id !== "comments" && count > 0 ? <span className="text-xs text-muted-foreground">{count}</span> : null}
              </button>
            ))}
            <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={() => { void commentsQuery.refetch(); void runsQuery.refetch(); void activityQuery.refetch(); void subtasksQuery.refetch(); }}><RefreshCw className="size-3.5" />刷新</Button>
          </div>

          {uploadError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">附件处理失败：{uploadError}</p> : null}

          {(attachments.length > 0 || documents.length > 0 || documentEditor) ? (
            <section aria-label="任务文档与附件" className="flex flex-col gap-2">
              {attachments.length > 0 ? (
                <div className="rounded-lg border border-border bg-card">
                  <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium" aria-expanded={attachmentGroupOpen} onClick={() => setAttachmentGroupOpen((open) => !open)}><Paperclip className="size-4 text-muted-foreground" />附件（{attachments.length}）</button>
                  {attachmentGroupOpen ? <div className="flex flex-col gap-0.5 border-t border-border p-2">{attachments.map((attachment) => {
                    const name = attachment.originalFilename ?? "附件";
                    const contentPath = attachment.openPath || attachment.contentPath || `/api/attachments/${attachment.id}/content`;
                    return <div key={attachment.id} className="flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent">
                      <a href={contentPath} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-1 items-center gap-2 text-sm text-foreground hover:underline"><FileText className="size-3.5 shrink-0 text-muted-foreground" /><span className="truncate">{name}</span><span className="shrink-0 text-xs text-muted-foreground">{formatBytes(attachment.byteSize)}</span></a>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setPreviewAttachment(attachment)}>预览</Button>
                      <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={() => { if (window.confirm(`确认删除附件「${name}」？`)) void removeAttachmentItem(attachment); }}><Trash2 className="size-3.5" />删除</Button>
                    </div>;
                  })}</div> : null}
                </div>
              ) : null}
              {documents.length > 0 ? (
                <div className="rounded-lg border border-border bg-card">
                  <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium" aria-expanded={documentGroupOpen} onClick={() => setDocumentGroupOpen((open) => !open)}><FileText className="size-4 text-muted-foreground" />任务文档（{documents.length}）</button>
                  {documentGroupOpen ? <div className="flex flex-col gap-1 border-t border-border p-2">{documents.map((doc) => {
                    const previewOpen = openDocuments.has(doc.id);
                    return <div key={doc.id} className="rounded-md px-1 py-1">
                      <div className="flex min-w-0 items-center gap-2">
                        <button type="button" aria-expanded={previewOpen} className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1 text-left text-sm font-medium hover:bg-accent" onClick={() => setOpenDocuments((current) => { const next = new Set(current); if (next.has(doc.id)) next.delete(doc.id); else next.add(doc.id); return next; })}><FileText className="size-3.5 shrink-0 text-muted-foreground" /><span className="truncate">{doc.title || doc.key}</span></button>
                        <span className="shrink-0 text-xs text-muted-foreground">v{doc.latestRevisionNumber || 1} · {formatRelative(doc.updatedAt)}</span>
                        <Button type="button" size="sm" variant="ghost" onClick={() => openDocumentEditor(doc)}>编辑</Button>
                      </div>
                      {previewOpen ? <div className="px-2 py-2"><MarkdownBody className="text-sm leading-6">{doc.body ?? ""}</MarkdownBody></div> : null}
                    </div>;
                  })}</div> : null}
                </div>
              ) : null}
              {documentEditor ? (
                <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3" role="group" aria-label={documentEditor.mode === "edit" ? "编辑文档" : "新建文档"}>
                  <div className="flex flex-wrap items-center gap-2">
                    <input aria-label="文档标识" placeholder="文档标识（小写字母、数字、-或_）" disabled={documentEditor.mode === "edit"} value={documentEditor.key} onChange={(event) => setDocumentEditor({ ...documentEditor, key: event.target.value })} className="h-9 min-w-40 flex-1 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
                    <input aria-label="文档标题" placeholder="文档标题" value={documentEditor.title} onChange={(event) => setDocumentEditor({ ...documentEditor, title: event.target.value })} className="h-9 min-w-40 flex-1 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
                  </div>
                  <textarea aria-label={tr("文档正文（Markdown）")} placeholder={tr("文档正文（Markdown）")} rows={9} value={documentEditor.body} onChange={(event) => setDocumentEditor({ ...documentEditor, body: event.target.value })} className="min-h-40 w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring" />
                  {documentError ? <p role="alert" className="text-xs text-destructive">{documentError}</p> : null}
                  <div className="flex items-center gap-2"><span className="mr-auto text-xs text-muted-foreground">{tr("Markdown 格式")}</span><Button type="button" size="sm" disabled={documentSaving} onClick={() => void saveDocument()}>{documentSaving ? "保存中…" : tr("Save")}</Button><Button type="button" size="sm" variant="ghost" disabled={documentSaving} onClick={() => { setDocumentEditor(null); setDocumentError(null); }}>{tr("Cancel")}</Button></div>
                </div>
              ) : null}
            </section>
          ) : null}

          {tab === "comments" ? (
            <section role="tabpanel" aria-label="评论与运行记录" className="flex flex-col gap-2.5">
              <h2 className="text-sm font-semibold text-foreground">评论与运行记录（{commentCount}）</h2>
              {commentsQuery.isLoading && !commentsQuery.data ? <SkeletonLines count={3} /> : null}
              {commentsQuery.isError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">评论加载失败：{commentsQuery.error instanceof Error ? commentsQuery.error.message : "未知错误"}</p> : null}
              {runsQuery.isError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">运行记录加载失败：{runsQuery.error instanceof Error ? runsQuery.error.message : "未知错误"}</p> : null}
              {!commentsQuery.isLoading && !commentsQuery.isError && timeline.length === 0 ? <EmptyState title="还没有评论或运行记录" hint="在下方输入框留下第一条评论，或切换到对话式继续任务。" /> : null}
              {timeline.map((entry) => entry.kind === "comment" ? <CommentCard key={`comment:${entry.data.id}`} comment={entry.data} agentMap={agentMap} onCopy={(body) => void copyText(body, "评论")} /> : <RunCard key={`run:${entry.data.runId}`} run={entry.data} agentMap={agentMap} />)}
            </section>
          ) : null}

          {tab === "subtasks" ? (
            <section role="tabpanel" aria-label="子任务" className="flex flex-col gap-2.5">
              <h2 className="text-sm font-semibold text-foreground">直接子任务（{subtasks.length}）</h2>
              {subtasksQuery.isLoading && !subtasksQuery.data ? <SkeletonLines count={3} /> : null}
              {subtasksQuery.isError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">子任务加载失败：{subtasksQuery.error instanceof Error ? subtasksQuery.error.message : "未知错误"}</p> : null}
              {!subtasksQuery.isLoading && !subtasksQuery.isError && subtasks.length === 0 ? <EmptyState title="没有直接子任务" hint="该任务下的直接子任务会显示在这里。" /> : null}
              {subtasks.map((item) => {
                const agent = item.assigneeAgentId ? agentMap.get(item.assigneeAgentId) : null;
                const owner = agent?.name ?? (item.assigneeAgentId ? `Agent ${item.assigneeAgentId.slice(0, 8)}` : "未分配");
                return <Link key={item.id} to={`/issues/${item.identifier || item.id}`} className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3 transition-colors hover:bg-accent">
                  <div className="flex flex-wrap items-center gap-2"><StatusPill status={item.status} className="h-5 px-2 text-xs" /><span className="font-mono text-xs text-muted-foreground">{item.identifier || item.id.slice(0, 8)}</span><span className="text-xs text-muted-foreground">{PRIORITY_LABELS[item.priority] ?? item.priority ?? "中"}</span><span className="ml-auto text-xs text-muted-foreground">{formatRelative(item.updatedAt || item.createdAt)}</span></div>
                  <div className="text-sm font-semibold leading-normal">{item.title || "（未命名子任务）"}</div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Avatar name={owner} kind={agent ? "agent" : "user"} /><span>{owner}</span><span className="ml-auto inline-flex items-center gap-0.5 text-foreground">打开<ArrowUpRight className="size-3" /></span></div>
                </Link>;
              })}
            </section>
          ) : null}

          {tab === "activity" ? (
            <section role="tabpanel" aria-label="活动" className="flex flex-col gap-2.5">
              <h2 className="text-sm font-semibold text-foreground">活动（{activity.length}）</h2>
              {activityQuery.isLoading && !activityQuery.data ? <SkeletonLines count={3} /> : null}
              {activityQuery.isError ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">活动加载失败：{activityQuery.error instanceof Error ? activityQuery.error.message : "未知错误"}</p> : null}
              {!activityQuery.isLoading && !activityQuery.isError && activity.length === 0 ? <EmptyState title="暂无活动记录" hint="任务的状态、文档与评论变更会显示在这里。" /> : null}
              {[...activity].sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt))).map((item) => <ActivityItem key={item.id} item={item} agentMap={agentMap} />)}
            </section>
          ) : null}
        </div>
      </div>

      <div className="shrink-0 border-t border-border bg-background">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-1.5 px-4 py-3 md:px-6">
          {reopenNotice ? <div role="note" className="rounded-md border border-warning/35 bg-warning-surface px-2.5 py-1.5 text-xs">该任务{STATUS_LABELS[liveIssue.status] ?? liveIssue.status}，发送评论会重新打开任务并通知负责人。</div> : null}
          {pendingAttachments.length > 0 ? <div className="flex flex-wrap gap-1.5">{pendingAttachments.map((attachment) => <span key={attachment.id} className="inline-flex h-6 max-w-full items-center gap-1 rounded-full border border-border bg-card pl-2 pr-1 text-xs"><Paperclip className="size-3 shrink-0 text-muted-foreground" /><span className="max-w-56 truncate">{attachment.originalFilename ?? "附件"}</span><button type="button" aria-label={`移除待发送附件 ${attachment.originalFilename ?? "附件"}`} className="inline-flex size-4 items-center justify-center rounded-full hover:bg-accent" onClick={() => setPendingAttachments((current) => current.filter((item) => item.id !== attachment.id))}>×</button></span>)}</div> : null}
          <div className="flex flex-col rounded-xl border border-border bg-card transition-colors focus-within:border-foreground/35 focus-within:ring-3 focus-within:ring-ring/15">
            <textarea
              ref={commentInputRef}
              rows={2}
              value={draft}
              aria-label="评论内容"
              placeholder={tr("写评论…  支持 Markdown，⌘/Ctrl + Enter 发送")}
              onChange={(event) => { const next = event.target.value; setDraft(next); setSubmitError(null); writeStorage(DRAFT_KEY_PREFIX + taskKey, next); }}
              onKeyDown={(event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
                if (event.key === "Enter" && !event.metaKey && !event.ctrlKey) event.stopPropagation();
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && !event.nativeEvent.isComposing) { event.preventDefault(); void submitComment(); }
              }}
              className="max-h-52 min-h-14 w-full resize-none rounded-xl bg-transparent px-3 pt-2.5 text-sm leading-6 outline-none placeholder:text-muted-foreground/75"
            />
            <div className="flex min-w-0 items-center gap-2 px-2 pb-2">
              <input ref={commentAttachmentInputRef} type="file" multiple className="hidden" onChange={(event) => { const files = Array.from(event.target.files ?? []); event.target.value = ""; void uploadCommentFiles(files); }} />
              <Button type="button" variant="ghost" size="icon-sm" aria-label="添加评论附件" title="添加评论附件" disabled={uploading} onClick={() => commentAttachmentInputRef.current?.click()}><Paperclip className="size-4" /></Button>
              <span className="ml-auto truncate text-xs text-muted-foreground">{currentUserName} · 当前用户</span>
              <Button type="button" size="sm" disabled={submitting || !draft.trim()} onClick={() => void submitComment()}><Send className="size-3.5" />{submitting ? "发送中…" : "发表评论"}</Button>
            </div>
          </div>
          {submitError ? <div role="alert" className="flex flex-wrap items-center gap-1 text-xs text-destructive"><span>发送失败：{submitError}，草稿已保留。</span><button type="button" className="font-medium underline" disabled={submitting} onClick={() => void submitComment()}>重试发送</button></div> : null}
        </div>
      </div>

      {previewAttachment ? <AttachmentPreview attachment={previewAttachment} onClose={() => setPreviewAttachment(null)} /> : null}
    </div>
  );
}

function CommentCard({ comment, agentMap, onCopy }: { comment: IssueComment; agentMap: Map<string, { name: string }>; onCopy: (body: string) => void }) {
  const agent = comment.authorType === "agent" && comment.authorAgentId ? agentMap.get(comment.authorAgentId) : null;
  const name = agent?.name ?? (comment.authorType === "agent" && comment.authorAgentId ? `Agent ${comment.authorAgentId.slice(0, 8)}` : comment.authorType === "system" ? "系统" : comment.authorUserId ? `用户 ${comment.authorUserId.slice(0, 8)}` : "成员");
  const kind = comment.authorType === "agent" ? "agent" : comment.authorType === "system" ? "system" : "user";
  return (
    <article className="rounded-lg border border-border bg-card px-3.5 py-3">
      <header className="flex min-w-0 items-center gap-2">
        <Avatar name={name} kind={kind} />
        <span className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="text-sm font-semibold text-foreground">{name}</span>
          <span className="text-xs text-muted-foreground">{kind === "agent" ? tr("Agent") : kind === "system" ? "系统" : "成员"}</span>
          {comment.onBehalfOfUserId && kind === "agent" ? <span className="text-xs text-muted-foreground">代理执行</span> : null}
        </span>
        <time className="ml-auto shrink-0 text-xs text-muted-foreground" title={formatDateTime(comment.createdAt, true)}>{formatDateTime(comment.createdAt)}</time>
        <Button type="button" variant="ghost" size="icon-xs" aria-label="复制评论" title="复制评论" onClick={() => onCopy(comment.body ?? "")}><Copy className="size-3" /></Button>
      </header>
      <div className="mt-2 text-sm leading-6"><MarkdownBody>{comment.body ?? ""}</MarkdownBody></div>
      {comment.updatedAt && comment.createdAt && String(comment.updatedAt) !== String(comment.createdAt) ? <div className="mt-1.5 text-xs text-muted-foreground">编辑于 {formatDateTime(comment.updatedAt)}</div> : null}
    </article>
  );
}

function RunCard({ run, agentMap }: { run: RunForIssue; agentMap: Map<string, { name: string }> }) {
  const name = agentMap.get(run.agentId)?.name ?? `Agent ${run.agentId.slice(0, 8)}`;
  const duration = formatDuration(run.startedAt, run.finishedAt);
  const usage = run.usageJson && typeof run.usageJson === "object" ? run.usageJson : null;
  const tokens = usage ? usage.inputTokens ?? usage.input_tokens ?? null : null;
  const outputTokens = usage ? usage.outputTokens ?? usage.output_tokens ?? null : null;
  return (
    <article className="rounded-lg border border-border bg-card px-3.5 py-3">
      <header className="flex min-w-0 items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm font-semibold"><Activity className="size-3.5 text-muted-foreground" />{name} 的运行<span className="rounded-sm bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">{RUN_LABELS[run.status] ?? run.status ?? "未知"}</span></span>
        <time className="ml-auto shrink-0 text-xs text-muted-foreground">{formatDateTime(run.startedAt ?? run.createdAt)}</time>
      </header>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {duration ? <span>耗时 {duration}</span> : null}
        {run.adapterType ? <span>执行器 {run.adapterType}</span> : null}
        {tokens !== null && outputTokens !== null ? <span>{tr("Token 输入")}{" "}{String(tokens)} / 输出 {String(outputTokens)}</span> : null}
      </div>
      {run.error ? <div role="note" className="mt-2 text-xs text-destructive">{run.error}</div> : null}
    </article>
  );
}

function ActivityItem({ item, agentMap }: { item: { action: string; actorType: string; actorId: string; actorName?: string; details: Record<string, unknown> | null; createdAt: string | Date; id: string }; agentMap: Map<string, { name: string }> }) {
  const kind = item.actorType === "agent" ? "agent" : item.actorType === "system" ? "system" : "user";
  const name = item.actorName || (item.actorType === "agent" ? agentMap.get(item.actorId)?.name ?? `Agent ${item.actorId.slice(0, 8)}` : item.actorType === "system" ? "系统" : "成员");
  const changes = item.details?.changes && typeof item.details.changes === "object" ? item.details.changes as Record<string, { from?: unknown; to?: unknown }> : {};
  const notes: string[] = [];
  for (const [field, change] of Object.entries(changes)) {
    if (!change || !("to" in change) || field === "statusVersion" || field === "completedAt" || field === "updatedAt") continue;
    if (field === "status") notes.push(`状态由「${STATUS_LABELS[String(change.from)] ?? change.from ?? "—"}」变更为「${STATUS_LABELS[String(change.to)] ?? change.to ?? "—"}」`);
    else if (field === "priority") notes.push(`优先级由「${PRIORITY_LABELS[String(change.from)] ?? change.from ?? "—"}」变更为「${PRIORITY_LABELS[String(change.to)] ?? change.to ?? "—"}」`);
    else if (field === "assigneeAgentId" || field === "assigneeUserId") notes.push("负责人发生变更");
    else if (field === "title") notes.push("标题发生变更");
  }
  const snippet = typeof item.details?.bodySnippet === "string" ? item.details.bodySnippet.replace(/\s+/g, " ").trim().slice(0, 180) : "";
  return (
    <li className="flex gap-2 rounded-lg border border-border bg-card px-3 py-2.5" data-activity-action={item.action}>
      <Avatar name={name} kind={kind} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs"><span className="font-semibold text-foreground">{name}</span><span className="text-muted-foreground">{ACTIVITY_LABELS[item.action] ?? item.action ?? "记录了活动"}</span><time className="ml-auto text-muted-foreground">{formatDateTime(item.createdAt)}</time></div>
        {notes.length > 0 ? <ul className="mt-1 list-disc pl-4 text-xs text-muted-foreground">{notes.map((note, index) => <li key={index}>{note}</li>)}</ul> : null}
        {typeof item.details?.title === "string" && item.action.startsWith("issue.document") ? <div className="mt-1 text-xs text-muted-foreground">文档：{item.details.title}</div> : null}
        {snippet ? <div className="mt-1 border-l-2 border-border pl-2 text-xs text-muted-foreground">{snippet.length >= 180 ? `${snippet}…` : snippet}</div> : null}
        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground"><code className="truncate font-mono text-xs text-muted-foreground">{item.action}</code><span>{formatDateTime(item.createdAt, true)}</span></div>
      </div>
    </li>
  );
}

function AttachmentPreview({ attachment, onClose }: { attachment: IssueAttachment; onClose: () => void }) {
  const name = attachment.originalFilename ?? "附件";
  const src = attachment.openPath || attachment.contentPath || `/api/attachments/${attachment.id}/content`;
  const isImage = (attachment.contentType ?? "").startsWith("image/");
  const isText = (attachment.contentType ?? "").startsWith("text/");
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  useEffect(() => {
    if (!isText) return;
    let cancelled = false;
    void fetch(src, { credentials: "same-origin" }).then((response) => response.ok ? response.text() : Promise.reject(new Error(`HTTP ${response.status}`))).then((value) => { if (!cancelled) setText(value); }).catch(() => { if (!cancelled) setText(null); });
    return () => { cancelled = true; };
  }, [isText, src]);
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 p-5" role="dialog" aria-modal="true" aria-label={`附件预览：${name}`} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-dialog">
        <div className="flex items-center gap-2 border-b border-border px-3.5 py-2.5 text-sm"><strong className="min-w-0 flex-1 truncate">{name}</strong><Button type="button" size="sm" variant="ghost" onClick={onClose}>关闭</Button></div>
        <div className="min-h-0 flex-1 overflow-auto bg-background p-3.5">
          {isImage ? <img src={src} alt={name} className="mx-auto block max-h-full max-w-full object-contain" /> : isText && text !== null ? <pre className="m-0 whitespace-pre-wrap break-words font-mono text-xs leading-6 text-foreground">{text}</pre> : <div className="py-10 text-center text-sm text-muted-foreground">暂不支持内嵌预览，<a className="text-info underline" href={src} target="_blank" rel="noopener noreferrer">在新标签页打开</a>。</div>}
        </div>
      </div>
    </div>
  );
}
