import { tr } from "@/i18n";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Copy, ExternalLink, Loader2 } from "lucide-react";
import { authApi } from "@/api/auth";
import { healthApi } from "@/api/health";
import { chatEndpointsApi } from "@/api/chatEndpoints";
import { Button } from "@/components/ui/button";
import { SetupWizardFooter } from "@/components/SetupWizard";
import { useQueryView } from "@/components/QueryView";
import { copyTextToClipboard } from "@/lib/clipboard";
import { queryKeys } from "@/lib/queryKeys";
import { ANALYTICS_MASK_CLASS } from "@/lib/analytics/privacy";
import { cn } from "@/lib/utils";
import { telegramBotLink } from "./setup-state";

export function TelegramIdentityStep({
  endpointId,
  botUsername,
  testStartedAt,
  onLinkedChange,
  onConnected,
  onSaveExit,
}: {
  endpointId: string;
  botUsername?: string | null;
  testStartedAt?: string | null;
  onLinkedChange?: (linked: boolean) => void;
  onConnected: () => void;
  onSaveExit: () => void;
}) {
  const client = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const session = useQuery({
    queryKey: queryKeys.auth.session,
    queryFn: authApi.getSession,
  });
  const sessionView = useQueryView(session);
  const health = useQuery({
    queryKey: queryKeys.health,
    queryFn: healthApi.get,
  });
  const healthView = useQueryView(health);
  const identities = useQuery({
    queryKey: queryKeys.chatEndpoints.principals(endpointId),
    queryFn: () => chatEndpointsApi.listPrincipals(endpointId),
    refetchInterval: 1_500,
  });
  const identitiesView = useQueryView(identities);
  const local = health.data?.deploymentMode === "local_trusted";
  const userId = local ? "local-board" : session.data?.user.id;
  const userLabel = local
    ? "Local Board"
    : session.data?.user.name || session.data?.user.email;

  const allIdentities = identities.data ?? [];
  const alreadyLinkedToMe = allIdentities.some(
    (identity) =>
      identity.status === "linked" && identity.paperclipUserId === userId,
  );
  const candidates = allIdentities.filter(
    (identity) =>
      (identity.status === "linked" && identity.paperclipUserId === userId) ||
      (identity.lastConnectAt &&
        (!testStartedAt ||
          Date.parse(identity.lastConnectAt) >= Date.parse(testStartedAt))),
  );
  const linkedToMe = alreadyLinkedToMe;

  useEffect(() => {
    onLinkedChange?.(linkedToMe);
  }, [linkedToMe, onLinkedChange]);

  const connectCommand = "/connect";
  const cleanUsername = botUsername?.replace(/^@/, "").trim();
  const deepLink = telegramBotLink(botUsername, "connect");

  const link = useMutation({
    mutationFn: async (principalId: string) => {
      const { confirmationUrl } = await chatEndpointsApi.createLinkIntent(
        endpointId,
        principalId,
      );
      const token = new URL(
        confirmationUrl,
        window.location.origin,
      ).searchParams.get("token");
      if (!token) {
        throw new Error(
          "Could not create the account confirmation. Try again.",
        );
      }
      await chatEndpointsApi.confirmIdentityLink(token);
    },
    onSuccess: () =>
      client.invalidateQueries({
        queryKey: queryKeys.chatEndpoints.principals(endpointId),
      }),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">{tr("Connect your Telegram account")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{tr("Open the bot in Telegram and tap Start (or send")}{" "}
          <code className="font-mono">{tr("/connect")}</code>{tr(") so Paperclip can identify your account. This won't start agent work.")}{" "}</p>
      </div>

      {cleanUsername && (
        <div>
          <Button asChild variant="outline">
            <a href={deepLink} target="_blank" rel="noopener noreferrer">{tr("Open @")}{cleanUsername}{" "}{tr("in Telegram")}{" "}<ExternalLink className="size-4" />
            </a>
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3">
        <code className="font-mono text-sm">{connectCommand}</code>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            void copyTextToClipboard(connectCommand).then(
              () => {
                setCopied(true);
                setCopyError(false);
              },
              () => setCopyError(true),
            );
          }}
        >
          <Copy className="size-4" />
          {copied ? tr("Copied") : tr("Copy command")}
        </Button>
      </div>
      {copyError && (
        <p role="alert" className="text-sm text-destructive">{tr("Couldn't copy the command. Select and copy it above.")}{" "}</p>
      )}

      {identitiesView.kind === "error" ? (
        <p role="alert" className="text-sm text-destructive">{tr("Couldn't check for your Telegram account. We'll keep trying.")}{" "}</p>
      ) : candidates.length === 0 ? (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Loader2 className="size-4 animate-spin" />{tr("Waiting for your connect command…")}{" "}</p>
      ) : (
        <div
          className={`space-y-3 rounded-lg border p-4 ${
            linkedToMe
              ? "border-(--status-task-done)/30 bg-(--status-task-done)/10"
              : "border-(--status-task-todo)/30 bg-(--status-task-todo)/10"
          }`}
        >
          <p className="text-sm">
            {linkedToMe ? (
              <>{tr("Your Telegram account is linked to")}{" "}
                <strong>{userLabel ?? tr("your Paperclip account")}</strong>{tr(". Future messages will use your Paperclip permissions.")}{" "}</>
            ) : (
              <>{tr("Choose your Telegram account below to link it to")}{" "}
                <strong>{userLabel ?? tr("your Paperclip account")}</strong>{tr(". Only confirm an account that belongs to you. Future messages will use your Paperclip permissions.")}{" "}</>
            )}
          </p>
          {candidates.map((identity) => {
            const mine =
              identity.status === "linked" &&
              identity.paperclipUserId === userId;
            return (
              <div
                key={identity.principalId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background p-3"
              >
                <div className={cn("min-w-0", ANALYTICS_MASK_CLASS)}>
                  <p className="text-sm font-medium">
                    {identity.externalLabel}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {identity.externalDetail}
                  </p>
                </div>
                {mine ? (
                  <p role="status" className="flex items-center gap-2 text-sm">
                    <CheckCircle2 className="size-4 text-(--status-task-done)" />{tr("Linked to you")}{" "}</p>
                ) : identity.status === "linked" ? (
                  <p className="text-sm text-muted-foreground">{tr("Linked to")}{" "}
                    {identity.paperclipUserLabel ?? "another Paperclip account"}
                  </p>
                ) : (
                  <Button
                    variant="outline"
                    disabled={!userId || link.isPending}
                    onClick={() => link.mutate(identity.principalId)}
                    aria-label={tr("Link {{v0}} to my Paperclip account", { v0: identity.externalLabel })}
                  >
                    {link.isPending &&
                      link.variables === identity.principalId && (
                        <Loader2 className="size-4 animate-spin" />
                      )}{tr("This is my Telegram account")}{" "}</Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!userId &&
        !session.isPending &&
        !health.isPending &&
        sessionView.kind !== "reconnecting" &&
        healthView.kind !== "reconnecting" && (
          <p role="alert" className="text-sm text-destructive">{tr("Sign in to Paperclip to link your Telegram account. Refresh this page after signing in.")}{" "}</p>
        )}
      {link.error ? (
        <p role="alert" className="text-sm text-destructive">{tr("Couldn't link your account. Check that you are a member of this company and try again.")}{" "}</p>
      ) : null}

      <SetupWizardFooter onSaveExit={onSaveExit} disabled={link.isPending}>
        <Button disabled={!linkedToMe} onClick={onConnected}>{tr("Continue to message test")}{" "}</Button>
      </SetupWizardFooter>
    </div>
  );
}
