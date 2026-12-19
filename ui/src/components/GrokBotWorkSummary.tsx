import { tr } from "@/i18n";
import { describeError } from "@/api/errors";
import { useQuery } from "@tanstack/react-query";
import { grokBotApi } from "@/api/grokBot";
import { Link } from "@/lib/router";
/** Reports observed Paperclip activity; this is not a provider availability indicator. */
export function GrokBotWorkSummary({ companyId, agentId }: { companyId: string; agentId: string }) {
  const state = useQuery({ queryKey: ["grok-binding", companyId, agentId], queryFn: ({ signal }) => grokBotApi.connection(companyId, agentId, signal), refetchInterval: 10000 });
  const data = state.data, binding = data?.binding, routine = binding?.routine;
  return <div className="space-y-2 text-sm">
    {state.error && <p role="alert" className="text-destructive">{tr("Connection status could not be refreshed.")}{" "}{describeError(state.error).body}</p>}
    <p>{data?.recoveryNeeded ? tr("Recovery needed") : binding?.assignment?.status === "offered" ? tr("Awaiting acknowledgement") : binding?.assignment ? tr("Working in Grok Bot") : routine?.verified ? tr("No active Paperclip work session") : tr("Connection setup incomplete")}</p>
    {data?.currentTask && <Link className="underline" to={`/issues/${data.currentTask.id}`}>{data.currentTask.identifier}: {data.currentTask.title}</Link>}
    <p className="text-muted-foreground">{tr("Queued tasks:")}{" "}{data?.queuedTaskCount ?? tr("Checking…")}</p>
    <p className="text-muted-foreground">{tr("Last contact:")}{" "}{routine?.lastContactAt ? new Date(routine.lastContactAt).toLocaleString() : tr("Not observed")}</p>
    <p className="text-xs text-muted-foreground">{tr("Shows Paperclip-reported activity. Open the Grok Bot desktop app to inspect the Bot’s complete activity.")}</p>
  </div>;
}
