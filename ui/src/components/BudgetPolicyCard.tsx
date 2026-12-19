import { tr } from "@/i18n";
import { uiRefresh, uiStyle } from "@/lib/ui-refresh";
import { centsToUsd, usdToCents } from "@paperclipai/shared";
import { useEffect, useId, useState } from "react";
import type { BudgetPolicySummary, BudgetWindowKind } from "@paperclipai/shared";
import { AlertTriangle, Clock, PauseCircle, ShieldAlert, Wallet } from "lucide-react";
import { cn, formatCents } from "../lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

function centsInputValue(value: number) {
  return (value / 100).toFixed(2);
}

function parseDollarInput(value: string) {
  const normalized = value.trim();
  if (normalized.length === 0) return 0;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100);
}

function parseRunCapInput(value: string) {
  const normalized = value.trim();
  if (normalized.length === 0) return 0;
  const parsed = Number(normalized);
  if (!Number.isInteger(parsed) || parsed < 0) return null;
  return parsed;
}

const WINDOW_LABELS: Record<BudgetWindowKind, string> = {
  calendar_month_utc: "Monthly UTC",
  lifetime: "Lifetime",
  rolling_24h: "Rolling 24 hours",
  rolling_72h: "Rolling 72 hours",
  rolling_7d: "Rolling 7 days",
};

const WINDOW_SHORT_LABELS: Record<BudgetWindowKind, string> = {
  rolling_24h: "24h",
  rolling_72h: "72h",
  rolling_7d: "7d",
  calendar_month_utc: "Month",
  lifetime: "Lifetime",
};

const RUN_CAP_WINDOW_OPTIONS: BudgetWindowKind[] = [
  "rolling_24h",
  "rolling_72h",
  "rolling_7d",
  "calendar_month_utc",
  "lifetime",
];

function windowLabel(windowKind: BudgetPolicySummary["windowKind"], metric: BudgetPolicySummary["metric"]) {
  const prefix = tr(WINDOW_LABELS[windowKind] ?? "Monthly UTC");
  return metric === "attempted_runs"
    ? tr("{{window}} attempted-run cap", { window: prefix })
    : tr("{{window}} budget", { window: prefix });
}

function formatRunCount(value: number) {
  const count = Math.round(value);
  return count === 1 ? tr("{{count}} run", { count }) : tr("{{count}} runs", { count });
}

function policyIndicator({ status, paused, metric }: BudgetPolicySummary) {
  if (!uiRefresh) {
    const hard = status === "hard_stop";
    const warning = status === "warning";
    return {
      label: paused ? tr("Paused") : warning ? tr("Warning") : hard ? tr("Hard stop") : tr("Healthy"),
      icon: hard ? ShieldAlert : warning ? AlertTriangle : metric === "attempted_runs" ? Clock : Wallet,
      text: hard ? "text-red-700 dark:text-red-300" : warning ? "text-amber-800 dark:text-amber-200" : "text-muted-foreground",
      surface: hard ? "text-red-700 dark:text-red-300 border-red-500/30 bg-red-500/10"
        : warning ? "text-amber-700 dark:text-amber-200 border-amber-500/30 bg-amber-500/10"
        : "text-emerald-700 dark:text-emerald-200 border-emerald-500/30 bg-emerald-500/10",
    };
  }
  if (status === "hard_stop") {
    return { label: paused ? tr("Paused") : tr("Hard stop"), icon: ShieldAlert, text: "text-destructive", surface: "border-destructive/30 bg-danger-surface" };
  }
  if (paused || status === "warning") {
    return { label: paused ? tr("Paused") : tr("Warning"), icon: paused ? PauseCircle : AlertTriangle, text: "text-warning", surface: "border-warning/30 bg-warning-surface" };
  }
  return { label: tr("Healthy"), icon: metric === "attempted_runs" ? Clock : Wallet, text: "text-success", surface: "border-success/30 bg-success-surface" };
}

export function BudgetPolicyCard({
  summary,
  onSave,
  onWindowKindChange,
  onUnpricedUsagePolicyChange,
  onReservationChange,
  isSaving,
  compact = false,
  variant = "card",
}: {
  summary: BudgetPolicySummary;
  onSave?: (amount: number) => void;
  onWindowKindChange?: (windowKind: BudgetWindowKind) => void;
  onReservationChange?: (cents: string) => void;
  onUnpricedUsagePolicyChange?: (policy: "block" | "allow") => void;
  isSaving?: boolean;
  compact?: boolean;
  variant?: "card" | "plain";
}) {
  const isRunCap = summary.metric === "attempted_runs";
  const [draftBudget, setDraftBudget] = useState(
    isRunCap ? String(summary.amount) : centsInputValue(summary.amount),
  );

  useEffect(() => {
    setDraftBudget(isRunCap ? String(summary.amount) : centsInputValue(summary.amount));
  }, [summary.amount, isRunCap]);

  const [reservation, setReservation] = useState(centsToUsd(summary.reservationCents ?? 0));
  const reservationErrorId = useId();
  useEffect(() => setReservation(centsToUsd(summary.reservationCents ?? 0)), [summary.reservationCents]);
  let reservationCents: string | null = null;
  try { if (!reservation.trim().startsWith("-")) reservationCents = usdToCents(reservation.trim()); } catch { /* Shown as invalid input below. */ }
  const reservationSection = onReservationChange ? <div className="space-y-2">
    <label className="text-sm">{tr("Reserve per run (USD)")}
      <Input aria-label={tr("Reserve per run (USD)")} aria-invalid={reservationCents === null} aria-describedby={reservationCents === null ? reservationErrorId : undefined}
        value={reservation} onChange={event => setReservation(event.target.value)} inputMode="decimal" />
    </label>
    {reservationCents === null && <p id={reservationErrorId} role="alert" className="text-xs text-destructive">{tr("Enter a valid amount of zero or more.")}</p>}
    <p className="text-xs text-muted-foreground">{tr("An estimate held before each run starts. Zero disables the estimate. Actual provider charges may exceed it.")}</p>
    <Button variant="outline" disabled={isSaving || reservationCents === null || reservationCents === (summary.reservationCents ?? "0.0000000")}
      onClick={() => { if (reservationCents !== null) onReservationChange(reservationCents); }}>{tr("Update reservation")}</Button>
  </div> : null;

  const advancedSettings = !isRunCap && (onReservationChange || onUnpricedUsagePolicyChange) ? (
    <details className="space-y-3">
      <summary className="cursor-pointer text-sm font-medium">{tr("Advanced settings")}</summary>
      <div className="space-y-4">
        {onUnpricedUsagePolicyChange && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={summary.unpricedUsagePolicy !== "allow"} disabled={isSaving}
              onChange={(event) => onUnpricedUsagePolicyChange(event.target.checked ? "block" : "allow")} />
            {tr("Block new work when usage has no reliable price")}
          </label>
        )}
        {reservationSection}
      </div>
    </details>
  ) : null;

  const parsedDraft = isRunCap ? parseRunCapInput(draftBudget) : parseDollarInput(draftBudget);
  const canSave = typeof parsedDraft === "number" && parsedDraft !== summary.amount && Boolean(onSave);
  const progress = summary.amount > 0 ? Math.min(100, summary.utilizationPercent) : 0;
  const { label, icon: StatusIcon, text, surface } = policyIndicator(summary);
  const isPlain = variant === "plain";
  const formatAmount = (value: number) => (isRunCap ? formatRunCount(value) : formatCents(value));

  const observedBudgetGrid = isPlain ? (
    <div className="grid gap-6 sm:grid-cols-2">
      <div>
        <div className="text-(length:--text-micro) uppercase tracking-(--tracking-caps) text-muted-foreground">
          {isRunCap ? tr("Attempted starts ({{window}})", { window: tr(WINDOW_SHORT_LABELS[summary.windowKind]) }) : tr("Observed")}
        </div>
        <div className="mt-2 text-xl font-semibold tabular-nums">{formatAmount(summary.observedAmount)}</div>
        <div className="mt-1 text-xs text-muted-foreground">
          {summary.amount > 0 ? tr("{{percent}}% of limit", { percent: summary.utilizationPercent }) : tr("No cap configured")}
        </div>
      </div>
      <div>
        <div className="text-(length:--text-micro) uppercase tracking-(--tracking-caps) text-muted-foreground">
          {isRunCap ? tr("Hard cap") : tr("Budget")}
        </div>
        <div className="mt-2 text-xl font-semibold tabular-nums">
          {summary.amount > 0 ? formatAmount(summary.amount) : tr("Disabled")}
        </div>
        <div className="mt-1 text-xs text-muted-foreground">
          {tr("Soft alert at {{percent}}%", { percent: summary.warnPercent })}{isRunCap ? tr(" · Pre-lease enforced") : ""}{summary.paused && summary.pauseReason ? tr(" · {{reason}} pause", { reason: summary.pauseReason }) : ""}
        </div>
      </div>
    </div>
  ) : (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className={`rounded-xl border border-border/70 ${uiStyle("bg-black/[0.18]", "bg-muted")} px-4 py-3`}>
        <div className="text-(length:--text-micro) uppercase tracking-(--tracking-caps) text-muted-foreground">
          {isRunCap ? tr("Attempted starts ({{window}})", { window: tr(WINDOW_SHORT_LABELS[summary.windowKind]) }) : tr("Observed")}
        </div>
        <div className="mt-2 text-xl font-semibold tabular-nums">{formatAmount(summary.observedAmount)}</div>
        <div className="mt-1 text-xs text-muted-foreground">
          {summary.amount > 0 ? tr("{{percent}}% of limit", { percent: summary.utilizationPercent }) : tr("No cap configured")}
        </div>
      </div>
      <div className={`rounded-xl border border-border/70 ${uiStyle("bg-black/[0.18]", "bg-muted")} px-4 py-3`}>
        <div className="text-(length:--text-micro) uppercase tracking-(--tracking-caps) text-muted-foreground">
          {isRunCap ? tr("Hard cap") : tr("Budget")}
        </div>
        <div className="mt-2 text-xl font-semibold tabular-nums">
          {summary.amount > 0 ? formatAmount(summary.amount) : tr("Disabled")}
        </div>
        <div className="mt-1 text-xs text-muted-foreground">
          {tr("Soft alert at {{percent}}%", { percent: summary.warnPercent })}{isRunCap ? tr(" · Pre-lease enforced") : ""}{summary.paused && summary.pauseReason ? tr(" · {{reason}} pause", { reason: summary.pauseReason }) : ""}
        </div>
      </div>
    </div>
  );

  const progressSection = (
    <div className="space-y-2">
      {!isRunCap && summary.pendingRunCount > 0 && <p className="text-sm text-destructive">{tr("{{count}} completed runs await accounting.", { count: summary.pendingRunCount })}</p>}
      {!isRunCap && summary.unpricedEventCount > 0 && (
        <p className="text-sm text-destructive">{tr("{{count}} usage events are unpriced. Known spend excludes their unknown cost.", { count: summary.unpricedEventCount })}</p>
      )}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{tr("Remaining")}</span>
        <span>{summary.amount > 0 ? formatAmount(summary.remainingAmount) : tr("Unlimited")}</span>
      </div>
      <div className={cn("h-2 overflow-hidden rounded-full", isPlain ? "bg-border/70" : "bg-muted/70")}>
        <div
          role="progressbar"
          aria-valuenow={Math.round(progress)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={tr("Budget utilization: {{percent}}% used", { percent: Math.round(progress) })}
          className={cn(
            "h-full rounded-full transition-(--tp-width-background-color) duration-200",
            summary.status === "hard_stop"
              ? "bg-(--status-task-blocked)"
              : summary.status === "warning"
                ? "bg-(--status-task-todo)"
                : "bg-(--status-task-done)",
          )}
          style={{ width: `${progress}%` }}
        />
      </div>
      {isRunCap && summary.attemptBreakdown && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground tabular-nums">
          <span>{tr("Manual:")} <strong className="text-foreground">{summary.attemptBreakdown.manual}</strong></span>
          <span>{tr("Scheduled:")} <strong className="text-foreground">{summary.attemptBreakdown.scheduled}</strong></span>
          <span>{tr("Delegated:")} <strong className="text-foreground">{summary.attemptBreakdown.delegated}</strong></span>
          <span>{tr("Webhook:")} <strong className="text-foreground">{summary.attemptBreakdown.webhook}</strong></span>
          <span>{tr("Retried:")} <strong className="text-foreground">{summary.attemptBreakdown.retried}</strong></span>
          <span>{tr("Pre-lease failed:")} <strong className="text-foreground">{summary.attemptBreakdown.preLeaseFailed}</strong></span>
        </div>
      )}
    </div>
  );

  const pausedPane = summary.paused ? (
    <div className={cn("flex items-start gap-2 rounded-xl border px-3 py-2 text-sm", uiRefresh ? [text, surface] : "border-red-500/30 bg-red-500/10 text-red-900 dark:text-red-100")}>
      <PauseCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        {summary.scopeType === "project"
          ? tr("Execution is paused for this project until the budget block is resolved.")
          : tr("Heartbeats are paused for this scope until the budget block is resolved.")}
      </div>
    </div>
  ) : null;

  const saveSection = onSave ? (
    <div className={cn("space-y-3", isPlain ? "" : "rounded-xl border border-border/70 bg-background/50 p-3")}>
      {isRunCap && onWindowKindChange && (
        <div className="space-y-1.5">
          <div className="text-(length:--text-micro) uppercase tracking-(--tracking-caps) text-muted-foreground">
            {tr("Rolling window")}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {RUN_CAP_WINDOW_OPTIONS.map((kind) => (
              <button
                key={kind}
                type="button"
                disabled={isSaving}
                onClick={() => onWindowKindChange(kind)}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                  summary.windowKind === kind
                    ? "border-foreground/30 bg-foreground text-background"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {tr(WINDOW_SHORT_LABELS[kind])}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label className="text-(length:--text-micro) uppercase tracking-(--tracking-caps) text-muted-foreground">
            {isRunCap ? tr("Max attempted runs") : tr("Budget (USD)")}
          </label>
          <Input
            value={draftBudget}
            onChange={(event) => setDraftBudget(event.target.value)}
            className="mt-2"
            inputMode={isRunCap ? "numeric" : "decimal"}
            placeholder={isRunCap ? "0" : "0.00"}
          />
        </div>
        <Button
          onClick={() => {
            if (typeof parsedDraft === "number" && onSave) onSave(parsedDraft);
          }}
          disabled={!canSave || isSaving || parsedDraft === null}
        >
          {isSaving
            ? tr("Saving...")
            : isRunCap
              ? summary.amount > 0
                ? tr("Update cap")
                : tr("Set cap")
              : summary.amount > 0
                ? tr("Update budget")
                : tr("Set budget")}
        </Button>
      </div>
    </div>
  ) : null;

  if (isPlain) {
    return (
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-6">
          <div>
            <div className="text-(length:--text-micro) uppercase tracking-(--tracking-caps) text-muted-foreground">
              {tr(summary.scopeType)}
            </div>
            <div className="mt-2 text-xl font-semibold">{summary.scopeName}</div>
            <div className="mt-2 text-sm text-muted-foreground">{windowLabel(summary.windowKind, summary.metric)}</div>
          </div>
          <div
            className={cn(
              "inline-flex items-center gap-2 text-(length:--text-micro) uppercase tracking-(--tracking-caps)",
              text,
            )}
          >
            <StatusIcon className="h-3.5 w-3.5" />
            {label}
          </div>
        </div>

        {observedBudgetGrid}
        {progressSection}
        {pausedPane}
        {saveSection}
        {advancedSettings}
        {parsedDraft === null ? (
          <p className="text-xs text-destructive">
            {isRunCap ? tr("Enter a valid non-negative integer run cap.") : tr("Enter a valid non-negative dollar amount.")}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <Card className={cn("overflow-hidden border-border/70 bg-card/80", compact ? "" : "shadow-(--shadow-extract-2)")}>
      <CardHeader className={cn("gap-3", compact ? "px-4 pt-4 pb-2" : "px-5 pt-5 pb-3")}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-(length:--text-micro) uppercase tracking-(--tracking-caps) text-muted-foreground">
              {tr(summary.scopeType)}
            </div>
            <CardTitle className="mt-1 text-base">{summary.scopeName}</CardTitle>
            <CardDescription className="mt-1">{windowLabel(summary.windowKind, summary.metric)}</CardDescription>
          </div>
          <div className={cn("inline-flex items-center gap-2 rounded-full border px-3 py-1 text-(length:--text-micro) uppercase tracking-(--tracking-caps)", text, surface)}>
            <StatusIcon className="h-3.5 w-3.5" />
            {label}
          </div>
        </div>
      </CardHeader>
      <CardContent className={cn("space-y-4", compact ? "px-4 pb-4 pt-0" : "px-5 pb-5 pt-0")}>
        {observedBudgetGrid}
        {progressSection}
        {pausedPane}
        {saveSection}
        {advancedSettings}
        {parsedDraft === null ? (
          <p className="text-xs text-destructive">
            {isRunCap ? tr("Enter a valid non-negative integer run cap.") : tr("Enter a valid non-negative dollar amount.")}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
