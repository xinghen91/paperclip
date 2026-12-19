import { tr } from "@/i18n";
import { AgentAvatar } from "./AgentAvatar";
import { DashboardListRow } from "./DashboardListRow";
import { Link } from "@/lib/router";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { deriveInitials } from "./Identity";
import { IssueReferenceActivitySummary } from "./IssueReferenceActivitySummary";
import { timeAgo } from "../lib/timeAgo";
import { cn } from "../lib/utils";
import { formatActivityVerb } from "../lib/activity-format";
import { deriveProjectUrlKey, type ActivityEvent, type Agent } from "@paperclipai/shared";
import type { CompanyUserProfile } from "../lib/company-members";
import { useState, type ReactNode } from "react";
import { CellMarquee, HoveredCellContext, useCellMarqueeHover } from "./CellMarquee";

/** System-generated activity records identify their entity with an English
 * type label. Localize only that presentation label; the entity id, names and
 * titles always come from stored record content. */
function activityEntityLabel(entityType: string): string {
  const labels: Record<string, string> = {
    issue: "任务",
    agent: "Agent",
    project: "项目",
    goal: "目标",
    company: "组织",
    instance_settings: "实例设置",
    environment: "环境",
    environment_lease: "环境租约",
    approval: "审批",
    routine: "例行任务",
    heartbeat_run: "运行",
    tool_connection: "连接",
    tool_application: "应用",
    company_skill: "组织技能",
    plugin: "插件",
    user: "用户",
  };
  return labels[entityType] ?? tr(entityType.replace(/[._]/g, " "));
}

function entityLink(entityType: string, entityId: string, name?: string | null): string | null {
  switch (entityType) {
    case "issue": return `/issues/${name ?? entityId}`;
    case "agent": return `/agents/${entityId}`;
    case "project": return `/projects/${deriveProjectUrlKey(name, entityId)}`;
    case "goal": return `/goals/${entityId}`;
    case "approval": return `/approvals/${entityId}`;
    default: return null;
  }
}

export interface ActivityRowProps {
  event: ActivityEvent;
  agentMap: Map<string, Agent>;
  userProfileMap?: Map<string, CompanyUserProfile>;
  entityNameMap: Map<string, string>;
  entityTitleMap?: Map<string, string>;
  className?: string;
  appearance?: "default" | "refreshed" | "dashboard";
  density?: "comfortable" | "compact";
}

export function ActivityRow({ event, agentMap, userProfileMap, entityNameMap, entityTitleMap, className, appearance = "default", density = "comfortable" }: ActivityRowProps) {
  const verb = formatActivityVerb(event.action, event.details, { agentMap, userProfileMap });

  const isHeartbeatEvent = event.entityType === "heartbeat_run";
  const heartbeatAgentId = isHeartbeatEvent
    ? (event.details as Record<string, unknown> | null)?.agentId as string | undefined
    : undefined;

  const name = isHeartbeatEvent
    ? (heartbeatAgentId ? entityNameMap.get(`agent:${heartbeatAgentId}`) : null)
    : entityNameMap.get(`${event.entityType}:${event.entityId}`);

  const entityTitle = entityTitleMap?.get(`${event.entityType}:${event.entityId}`)
    ?? (event.entityType === "issue" && typeof event.details?.issueTitle === "string" ? event.details.issueTitle : undefined);

  const link = isHeartbeatEvent && heartbeatAgentId
    ? `/agents/${heartbeatAgentId}/runs/${event.entityId}`
    : entityLink(event.entityType, event.entityId, name);

  const actor = event.actorType === "agent" ? agentMap.get(event.actorId) : null;
  const userProfile = event.actorType === "user" ? userProfileMap?.get(event.actorId) : null;
  const actorName = actor?.name ?? (event.actorType === "system" ? tr("System") : userProfile?.label ?? (event.actorType === "user" ? tr("User") : event.actorId || tr("Unknown")));
  const actorAvatarUrl = userProfile?.image ?? null;
  const avatar = event.actorType === "agent" ? (
    <AgentAvatar agent={actor} name={actorName} size={24} className="@xl:self-center" />
  ) : (
    <Avatar size="sm" aria-hidden="true" className="@xl:self-center">
      {actorAvatarUrl && <AvatarImage src={actorAvatarUrl} alt="" />}
      <AvatarFallback>{deriveInitials(actorName)}</AvatarFallback>
    </Avatar>
  );

  if (appearance === "dashboard") {
    const isTask = event.entityType === "issue";
    const subject = isTask ? entityTitle || (name ? "" : tr("a task")) : [name ?? activityEntityLabel(event.entityType), entityTitle].filter(Boolean).join(" — ");
    return (
      <DashboardListRow
        leading={avatar}
        to={link}
        className={className}
        identifier={isTask ? name ?? undefined : undefined}
        timestamp={event.createdAt}
        metadata={<IssueReferenceActivitySummary event={event} compact />}
      >
        {actorName} <span className="text-muted-foreground">{verb}</span>{subject ? ` ${subject}` : !isTask && event.entityType !== "heartbeat_run" ? ` ${activityEntityLabel(event.entityType)}` : ""}
      </DashboardListRow>
    );
  }

  if (appearance === "refreshed") {
    const subject = event.entityType === "issue" ? entityTitle || name || tr("Task") : [name, entityTitle].filter(Boolean).join(" — ");
    return <RefreshedActivityRow event={event} avatar={avatar} actorName={actorName} verb={verb} subject={subject} identifier={event.entityType === "issue" ? name ?? undefined : undefined} link={link} density={density} className={className} />;
  }

  const inner = (
    <div className="space-y-2">
      <div className="flex items-start gap-2 @xl:grid @xl:grid-cols-(--dashboard-activity-list-columns) @xl:items-baseline">
        {avatar}
        <div className="flex min-w-0 flex-1 flex-col gap-1 @xl:contents">
          <div className="flex min-w-0 items-baseline gap-2 @xl:contents">
            <p className="flex h-6 min-w-0 flex-1 items-center gap-1.5">
              <span className="max-w-1/2 shrink-0 truncate" title={`${actorName} ${verb}`}>
                <span>{actorName}</span>{" "}
                <span className="text-muted-foreground">{verb}</span>
              </span>
              {event.entityType === "issue" ? (
                <span className="min-w-0 flex-1 truncate" title={entityTitle}>{entityTitle}</span>
              ) : (
                <span className="min-w-0 flex-1 truncate">
                  {(name ?? (event.entityType !== "heartbeat_run" ? activityEntityLabel(event.entityType) : null)) && (
                    <span className="font-medium">{name ?? activityEntityLabel(event.entityType)}</span>
                  )}
                  {entityTitle && <span className="text-muted-foreground"> — {entityTitle}</span>}
                </span>
              )}
            </p>
            <span className="ml-auto shrink-0 truncate text-right font-mono text-(length:--text-micro) text-muted-foreground @xl:w-(--dashboard-list-id-width)">
              {event.entityType === "issue" ? name : null}
            </span>
          </div>
          <div className="flex min-h-6 min-w-0 items-center @xl:contents">
            <span className="ml-auto w-(--dashboard-list-time-width) shrink-0 whitespace-nowrap text-right text-xs text-muted-foreground">
              {timeAgo(event.createdAt)}
            </span>
          </div>
        </div>
      </div>
      <IssueReferenceActivitySummary event={event} />
    </div>
  );

  const classes = cn(
    "dashboard-list-row text-sm",
    link && "cursor-pointer hover:bg-accent/50 transition-colors",
    className,
  );

  if (link) {
    return (
      <Link to={link} className={cn(classes, "no-underline text-inherit block")}>
        {inner}
      </Link>
    );
  }

  return (
    <div className={classes}>
      {inner}
    </div>
  );
}

function RefreshedActivityRow({ event, avatar, actorName, verb, subject, identifier, link, density, className }: {
  event: ActivityEvent; avatar: ReactNode; actorName: string; verb: string; subject: string;
  identifier?: string; link: string | null; density: "comfortable" | "compact"; className?: string;
}) {
  const { hoveredCell, onMouseMove, clearHoveredCell } = useCellMarqueeHover();
  const [focused, setFocused] = useState(false);
  const rowProps = {
    "data-slot": "activity-row",
    "data-density": density,
    className: cn("task-row-refreshed task-summary-row activity-row-refreshed", className),
    onMouseMove,
    onMouseLeave: () => { clearHoveredCell(); setFocused(false); },
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
  };
  const content = <>
    {avatar}
    <span data-marquee-cell="activity" className="min-w-0 flex-1">
      <CellMarquee cell="activity" active={focused} slot="task-row-title" tabbable={!link}>
        {actorName} {verb}{subject ? ` ${subject}` : ""}
      </CellMarquee>
    </span>
    <span data-slot="task-row-trailing" className="ml-auto flex shrink-0 items-center">
      {identifier ? <span data-slot="task-row-identifier" data-marquee-cell="identifier" className="shrink-0 text-right text-muted-foreground"><CellMarquee cell="identifier">{identifier}</CellMarquee></span> : null}
      <span data-slot="task-row-timestamp" data-marquee-cell="timestamp" className="shrink-0 text-right text-muted-foreground"><CellMarquee cell="timestamp">{timeAgo(event.createdAt)}</CellMarquee></span>
    </span>
  </>;
  return <HoveredCellContext.Provider value={hoveredCell}>
    {link ? <Link to={link} {...rowProps}>{content}</Link> : <div {...rowProps}>{content}</div>}
    <div className="activity-row-details"><IssueReferenceActivitySummary event={event} /></div>
  </HoveredCellContext.Provider>;
}
