"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fetchApiPayload } from "@/lib/api";
import { useLocale } from "@/lib/i18n";
import { parseTriggers, TriggersFormatError, type TriggerRow } from "@/lib/triggers";

type TriggerKind = "webhook" | "schedule";
type PendingStop = { row: TriggerRow; kind: TriggerKind };

type TriggerState =
  | { status: "loading" }
  | {
      status: "ready";
      webhooks: TriggerRow[];
      schedules: TriggerRow[];
      droppedWebhooks: number;
      droppedSchedules: number;
      diagnostics: string[];
    }
  | { status: "error"; kind: "load" | "format" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeReason(value: unknown): string | null {
  if (
    typeof value !== "string" ||
    /[\u0000-\u001f\u007f]/.test(value) ||
    /https?:\/\/|bearer\s|authorization\s*[:=]/i.test(value)
  ) {
    return null;
  }
  return value.trim().slice(0, 300) || null;
}

function isInactive(status: string) {
  return ["off", "disabled", "stopped", "inactive", "false"].includes(
    status.trim().toLowerCase(),
  );
}

function displayText(value: string) {
  return value ? value.slice(0, 80) : "—";
}

function TriggerTable({
  rows,
  columns,
  emptyText,
  kind,
  stopping,
  onStop,
  actionLabel,
  stopLabel,
  stoppingLabel,
  webhookInactive,
  scheduleInactive,
  openLegacyLabel,
}: {
  rows: TriggerRow[];
  columns: Array<{ key: keyof TriggerRow; label: string }>;
  emptyText: string;
  kind: TriggerKind;
  stopping: string | null;
  onStop: (row: TriggerRow, kind: TriggerKind) => void;
  actionLabel: string;
  stopLabel: string;
  stoppingLabel: string;
  webhookInactive: string;
  scheduleInactive: string;
  openLegacyLabel: string;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {columns.map(({ key, label }) => (
            <TableHead key={key}>{label}</TableHead>
          ))}
          <TableHead>{actionLabel}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length ? (
          rows.map((row, index) => (
            <TableRow key={`${row.name}-${index}`}>
              {columns.map(({ key }) => (
                <TableCell key={key} className="max-w-[240px] truncate">
                  {displayText(
                    key === "maskedUrl"
                      ? row.maskedUrl ?? ""
                      : typeof row[key] === "string"
                        ? row[key]
                        : "",
                  )}
                </TableCell>
              ))}
              <TableCell>
                <div className="flex flex-wrap items-center gap-2">
                  {((kind === "webhook" && row.id !== null) ||
                    (kind === "schedule" && row.id !== null && row.workflowId !== null)) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={stopping === `${kind}-${row.id}`}
                      onClick={() => onStop(row, kind)}
                    >
                      {stopping === `${kind}-${row.id}` ? stoppingLabel : stopLabel}
                    </Button>
                  )}
                  {isInactive(row.status) && (
                    <span className="text-xs text-muted-foreground">
                      {kind === "webhook" ? webhookInactive : scheduleInactive}{" "}
                      <a
                        href="/admin"
                        className="underline underline-offset-4"
                      >
                        {openLegacyLabel}
                      </a>
                    </span>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))
        ) : (
          <TableRow>
            <TableCell colSpan={columns.length + 1} className="py-8 text-center text-muted-foreground">
              {emptyText}
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

export function TriggersPage() {
  const router = useRouter();
  const { t } = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<TriggerState>({ status: "loading" });
  const [pendingStop, setPendingStop] = useState<PendingStop | null>(null);
  const [stopping, setStopping] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);

  async function stopTrigger() {
    if (!pendingStop || stopping) {
      return;
    }
    const { row, kind } = pendingStop;
    if (!row.id || (kind === "schedule" && !row.workflowId)) {
      return;
    }

    const actionId = `${kind}-${row.id}`;
    let path: string;
    if (kind === "webhook") {
      path = `/api/v1/hooks/${encodeURIComponent(row.id)}/delete`;
    } else if (row.workflowId) {
      path = `/api/v1/workflows/${encodeURIComponent(row.workflowId)}/schedule/${encodeURIComponent(row.id)}`;
    } else {
      return;
    }
    setStopping(actionId);
    setActionFeedback(null);
    try {
      const { response, payload } = await fetchApiPayload(path, { method: "DELETE" });
      const payloadRecord = isRecord(payload) ? payload : null;
      const success = response.ok && payloadRecord?.success !== false;
      const reason = safeReason(payloadRecord?.reason);
      setActionFeedback({
        kind: success ? "success" : "error",
        message:
          reason ??
          (success
            ? t("triggerStopSuccess")
            : t("triggerStopError").replace("{status}", String(response.status))),
      });
    } catch (error) {
      setActionFeedback({
        kind: "error",
        message: error instanceof Error ? error.message : t("triggerStopError").replace("{status}", "—"),
      });
    } finally {
      setPendingStop(null);
      setStopping(null);
      setAttempt((value) => value + 1);
    }
  }

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const { response, payload } = await fetchApiPayload("/api/v1/triggers", { method: "GET" });
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        if (!response.ok) {
          if (active) {
            setState({ status: "error", kind: "load" });
          }
          return;
        }
        const parsed = parseTriggers(payload);
        if (active) {
          setState({ status: "ready", ...parsed });
        }
      } catch (error) {
        if (active) {
          setState({
            status: "error",
            kind: error instanceof TriggersFormatError ? "format" : "load",
          });
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [attempt, router]);

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{t("triggersTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("triggersDescription")}</p>
      </div>

      {state.status === "loading" && (
        <p role="status" className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          {t("triggersLoading")}
        </p>
      )}
      {state.status === "error" && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-card p-6">
          <p className="text-sm text-destructive">
            {state.kind === "format" ? t("triggerFormatError") : t("triggerLoadError")}
          </p>
          <button
            type="button"
            className="mt-3 text-sm font-medium text-primary underline-offset-4 hover:underline"
            onClick={() => {
              setState({ status: "loading" });
              setAttempt((value) => value + 1);
            }}
          >
            {t("retry")}
          </button>
        </div>
      )}
      {actionFeedback && (
        <p
          role={actionFeedback.kind === "error" ? "alert" : "status"}
          className={`rounded-lg border px-4 py-3 text-sm ${
            actionFeedback.kind === "error"
              ? "border-destructive/30 text-destructive"
              : "border-primary/20 text-foreground"
          }`}
        >
          {actionFeedback.message}
        </p>
      )}

      {state.status === "ready" && (
        <>
          {(state.droppedWebhooks > 0 || state.droppedSchedules > 0) && (
            <p className="text-xs text-muted-foreground">
              {t("droppedTriggerEntries")}: {state.droppedWebhooks + state.droppedSchedules}
            </p>
          )}
          {state.diagnostics.length > 0 && (
            <p className="text-xs text-muted-foreground">{state.diagnostics.join("; ")}</p>
          )}
          <Card>
            <CardHeader>
              <CardTitle>{t("webhooksTitle")}</CardTitle>
              <CardDescription>{t("triggerUrl")}</CardDescription>
            </CardHeader>
            <CardContent>
              <TriggerTable
                rows={state.webhooks}
                emptyText={t("noWebhooks")}
                kind="webhook"
                stopping={stopping}
                actionLabel={t("actions")}
                stopLabel={t("triggerStop")}
                stoppingLabel={t("triggerStopping")}
                webhookInactive={t("webhookInactive")}
                scheduleInactive={t("scheduleInactive")}
                openLegacyLabel={t("triggerOpenLegacy")}
                onStop={(row, kind) => {
                  setActionFeedback(null);
                  setPendingStop({ row, kind });
                }}
                columns={[
                  { key: "name", label: t("triggerName") },
                  { key: "workflow", label: t("triggerWorkflow") },
                  { key: "environment", label: t("triggerEnvironment") },
                  { key: "status", label: t("triggerStatus") },
                  { key: "maskedUrl", label: t("triggerUrl") },
                ]}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t("schedulesTitle")}</CardTitle>
              <CardDescription>{t("triggerFrequency")}</CardDescription>
            </CardHeader>
            <CardContent>
              <TriggerTable
                rows={state.schedules}
                emptyText={t("noSchedules")}
                kind="schedule"
                stopping={stopping}
                actionLabel={t("actions")}
                stopLabel={t("triggerStop")}
                stoppingLabel={t("triggerStopping")}
                webhookInactive={t("webhookInactive")}
                scheduleInactive={t("scheduleInactive")}
                openLegacyLabel={t("triggerOpenLegacy")}
                onStop={(row, kind) => {
                  setActionFeedback(null);
                  setPendingStop({ row, kind });
                }}
                columns={[
                  { key: "name", label: t("triggerName") },
                  { key: "workflow", label: t("triggerWorkflow") },
                  { key: "frequency", label: t("triggerFrequency") },
                  { key: "status", label: t("triggerStatus") },
                ]}
              />
            </CardContent>
          </Card>
        </>
      )}
      {pendingStop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="trigger-stop-title"
            aria-describedby="trigger-stop-description"
            className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-background p-6 shadow-xl"
          >
            <div>
              <h3 id="trigger-stop-title" className="text-lg font-semibold">
                {t("triggerStopTitle")}
              </h3>
              <p id="trigger-stop-description" className="mt-2 text-sm text-muted-foreground">
                {pendingStop.kind === "webhook"
                  ? t("triggerStopWebhookConfirmation")
                  : t("triggerStopScheduleConfirmation")}
              </p>
            </div>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="inline font-medium">{t("triggerName")}: </dt>
                <dd className="inline">{pendingStop.row.name}</dd>
              </div>
              <div>
                <dt className="inline font-medium">{t("triggerWorkflow")}: </dt>
                <dd className="inline">{pendingStop.row.workflow || "—"}</dd>
              </div>
              <div>
                <dt className="inline font-medium">ID: </dt>
                <dd className="inline font-mono">{pendingStop.row.id}</dd>
              </div>
            </dl>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={stopping !== null}
                onClick={() => setPendingStop(null)}
              >
                {t("cancel")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={stopping !== null}
                onClick={() => void stopTrigger()}
              >
                {stopping ? t("triggerStopping") : t("triggerStop")}
              </Button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
