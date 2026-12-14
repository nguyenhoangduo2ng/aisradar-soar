"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Play, RefreshCw, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fetchApiPayload, getApiMessage } from "@/lib/api";
import {
  EXECUTION_ID_PATTERN,
  ExecutionsFormatError,
  formatDuration,
  isExecutionRunning,
  parseExecutionList,
  redactResultText,
  type WorkflowExecution,
} from "@/lib/executions";
import { useLocale } from "@/lib/i18n";

type PageState =
  | { status: "loading" }
  | {
      status: "ready";
      workflowName: string;
      hasWorkflowName: boolean;
      executions: WorkflowExecution[];
      droppedEntries: number;
      diagnostics: string[];
    }
  | { status: "error"; reason: "request" | "format" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function workflowNameFrom(value: unknown): string | null {
  if (!isRecord(value)) {
    return null;
  }
  if (typeof value.name === "string" && value.name.trim()) {
    return value.name.trim();
  }
  for (const key of ["workflow", "data"]) {
    const nested = value[key];
    if (isRecord(nested) && typeof nested.name === "string" && nested.name.trim()) {
      return nested.name.trim();
    }
  }
  return null;
}

function formatResult(value: string) {
  const truncated = value.length > 2000;
  return {
    text: truncated ? value.slice(0, 2000) : value,
    truncated,
  };
}

function statusClass(status: string) {
  const normalized = status.toUpperCase();
  if (["FINISHED", "SUCCESS", "SUCCESSFUL", "COMPLETED"].includes(normalized)) {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
  }
  if (["FAILURE", "FAILED", "ERROR", "ABORTED", "CANCELED", "CANCELLED"].includes(normalized)) {
    return "border-destructive/30 bg-destructive/10 text-destructive";
  }
  if (isExecutionRunning(status)) {
    return "border-primary/30 bg-primary/10 text-primary";
  }
  return "border-border bg-muted text-muted-foreground";
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex max-w-full items-center rounded-full border px-2.5 py-1 text-xs font-medium ${statusClass(status)}`}>
      <span className="truncate">{status}</span>
    </span>
  );
}

function WorkflowDialog({
  open,
  onOpenChange,
  labelledBy,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  labelledBy: string;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/50"
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange(false);
      }}
      onClose={() => onOpenChange(false)}
    >
      {children}
    </dialog>
  );
}

export function ExecutionsPage({
  workflowId,
  executionId,
}: {
  workflowId: string;
  executionId?: string;
}) {
  const router = useRouter();
  const { locale, t } = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState<PageState>({ status: "loading" });
  const [runDialogOpen, setRunDialogOpen] = useState(false);
  const [abortDialogOpen, setAbortDialogOpen] = useState(false);
  const [argumentJson, setArgumentJson] = useState("");
  const [runError, setRunError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [trackingTimedOut, setTrackingTimedOut] = useState(false);
  const [pollNow, setPollNow] = useState(0);
  const [currentTime, setCurrentTime] = useState<number | null>(null);
  const workflowIdValid = EXECUTION_ID_PATTERN.test(workflowId);
  const executionIdValid =
    executionId === undefined || EXECUTION_ID_PATTERN.test(executionId);

  useEffect(() => {
    if (!workflowIdValid || !executionIdValid) {
      return;
    }

    let active = true;
    async function load() {
      try {
        const [workflowResponse, executionsResponse] = await Promise.all([
          fetchApiPayload(`/api/v1/workflows/${encodeURIComponent(workflowId)}`),
          fetchApiPayload(`/api/v2/workflows/${encodeURIComponent(workflowId)}/executions`),
        ]);
        if (workflowResponse.response.status === 401 || executionsResponse.response.status === 401) {
          router.replace("/login");
          return;
        }
        if (
          !executionsResponse.response.ok ||
          (isRecord(executionsResponse.payload) && executionsResponse.payload.success === false)
        ) {
          if (active) {
            setPage({ status: "error", reason: "request" });
          }
          return;
        }

        const name = workflowResponse.response.ok
          ? workflowNameFrom(workflowResponse.payload)
          : null;
        const parsed = parseExecutionList(executionsResponse.payload);
        if (active) {
          setCurrentTime(Date.now());
          setPage({
            status: "ready",
            workflowName: name ?? workflowId,
            hasWorkflowName: name !== null,
            executions: parsed.executions,
            droppedEntries: parsed.droppedEntries,
            diagnostics: parsed.diagnostics,
          });
        }
      } catch (error) {
        if (active) {
          setPage({
            status: "error",
            reason: error instanceof ExecutionsFormatError ? "format" : "request",
          });
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [attempt, executionIdValid, router, workflowId, workflowIdValid]);

  useEffect(() => {
    if (!executionId || !executionIdValid || page.status !== "ready") {
      return;
    }
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController | null = null;
    const deadline = Date.now() + 120_000;

    async function poll() {
      if (!active) {
        return;
      }
      if (Date.now() >= deadline) {
        setTrackingTimedOut(true);
        return;
      }

      controller = new AbortController();
      try {
        const { response, payload } = await fetchApiPayload(
          `/api/v2/workflows/${encodeURIComponent(workflowId)}/executions`,
          { signal: controller.signal },
        );
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        if (!response.ok || (isRecord(payload) && payload.success === false)) {
          throw new Error(getApiMessage(isRecord(payload) ? payload : null) ?? t("executionLoadError"));
        }
        const parsed = parseExecutionList(payload);
        const current = parsed.executions.find((entry) => entry.executionId === executionId);
        if (active) {
          setCurrentTime(Date.now());
          setPollError(null);
          if (current) {
            setPage((previous) =>
              previous.status === "ready"
                ? { ...previous, executions: replaceExecution(previous.executions, current) }
                : previous,
            );
            if (!isExecutionRunning(current.status)) {
              return;
            }
          }
        }
      } catch (error) {
        if (active && !(error instanceof DOMException && error.name === "AbortError")) {
          setPollError(error instanceof Error ? error.message : t("requestFailed"));
        }
      }

      if (active && Date.now() < deadline) {
        timer = setTimeout(poll, 3000);
      } else if (active) {
        setTrackingTimedOut(true);
      }
    }

    timer = setTimeout(() => void poll(), pollNow === 0 ? 3000 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
      controller?.abort();
    };
  }, [executionId, executionIdValid, page.status, pollNow, router, t, workflowId]);

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "medium",
  });
  const selectedExecution =
    page.status === "ready" && executionId
      ? page.executions.find((execution) => execution.executionId === executionId)
      : undefined;

  if (!workflowIdValid || !executionIdValid) {
    return (
      <section role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-6">
        <p className="text-sm font-medium text-destructive">{t("executionFormatError")}</p>
      </section>
    );
  }

  function displayDate(timestamp: number | null) {
    return timestamp === null ? "—" : dateFormatter.format(new Date(timestamp));
  }

  function refresh() {
    setPage({ status: "loading" });
    setPollError(null);
    setTrackingTimedOut(false);
    setAttempt((value) => value + 1);
  }

  async function runWorkflow(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (page.status !== "ready" || !page.hasWorkflowName || running) {
      return;
    }

    const rawArgument = argumentJson.trim();
    if (new TextEncoder().encode(rawArgument).byteLength > 10 * 1024) {
      setRunError(t("executionArgumentTooLarge"));
      return;
    }

    let executionArgument: unknown = "";
    if (rawArgument) {
      try {
        executionArgument = JSON.parse(rawArgument);
      } catch {
        setRunError(t("executionArgumentInvalidJson"));
        return;
      }
    }

    setRunning(true);
    setRunError(null);
    try {
      const { response, payload } = await fetchApiPayload(
        `/api/v1/workflows/${encodeURIComponent(workflowId)}/run`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            execution_argument: executionArgument,
            execution_source: "form",
          }),
        },
      );
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (
        !response.ok ||
        (isRecord(payload) && payload.success === false)
      ) {
        setRunError(
          getApiMessage(isRecord(payload) ? payload : null) ?? t("workflowRunError"),
        );
        return;
      }
      const newExecutionId =
        isRecord(payload) && typeof payload.execution_id === "string"
          ? payload.execution_id
          : null;
      if (!newExecutionId || !EXECUTION_ID_PATTERN.test(newExecutionId)) {
        setRunError(t("workflowRunError"));
        return;
      }
      setRunDialogOpen(false);
      router.push(
        `/workflows/${encodeURIComponent(workflowId)}/executions/${encodeURIComponent(newExecutionId)}`,
      );
    } catch {
      setRunError(t("requestFailed"));
    } finally {
      setRunning(false);
    }
  }

  async function cancelExecution() {
    if (
      page.status !== "ready" ||
      !selectedExecution ||
      !isExecutionRunning(selectedExecution.status) ||
      canceling
    ) {
      return;
    }
    setCanceling(true);
    setCancelError(null);
    try {
      const { response, payload } = await fetchApiPayload(
        `/api/v1/workflows/${encodeURIComponent(workflowId)}/executions/${encodeURIComponent(selectedExecution.executionId)}/abort`,
        {
          method: "POST",
          headers: { Accept: "application/json" },
        },
      );
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok || (isRecord(payload) && payload.success === false)) {
        setCancelError(
          getApiMessage(isRecord(payload) ? payload : null) ?? t("executionCancelError"),
        );
        return;
      }
      setPollNow((value) => value + 1);
    } catch {
      setCancelError(t("executionCancelError"));
    } finally {
      setCanceling(false);
    }
  }

  if (page.status === "loading") {
    return (
      <Card aria-busy="true">
        <CardHeader>
          <Skeleton className="h-6 w-56" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (page.status === "error") {
    return (
      <section role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-6">
        <p className="text-sm font-medium text-destructive">
          {page.reason === "format" ? t("executionFormatError") : t("executionLoadError")}
        </p>
        <Button type="button" variant="outline" className="mt-4" onClick={refresh}>
          <RefreshCw aria-hidden="true" />
          {t("retry")}
        </Button>
      </section>
    );
  }

  const rows = executionId
    ? selectedExecution
      ? [selectedExecution]
      : []
    : page.executions;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          {executionId && (
            <Link
              href={`/workflows/${encodeURIComponent(workflowId)}/executions`}
              className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              {t("executionHistory")}
            </Link>
          )}
          <h2 className="truncate text-xl font-semibold">
            {executionId ? t("executionDetailsTitle") : t("executionHistoryTitle")}
          </h2>
          <p className="mt-1 truncate text-sm text-muted-foreground">{page.workflowName}</p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/workflows/${encodeURIComponent(workflowId)}`}
            prefetch={false}
            className="inline-flex items-center rounded-md px-3 text-sm font-medium text-primary hover:underline"
          >
            {t("workflowOverviewTitle")}
          </Link>
          {!executionId && page.hasWorkflowName && (
            <Button
              type="button"
              onClick={() => {
                setArgumentJson("");
                setRunError(null);
                setRunDialogOpen(true);
              }}
            >
              <Play aria-hidden="true" />
              {t("runWorkflow")}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={refresh}>
            <RefreshCw aria-hidden="true" />
            {t("retry")}
          </Button>
        </div>
      </div>

      {!page.hasWorkflowName && (
        <p role="alert" className="text-sm text-destructive">
          {t("workflowNameUnavailable")}
        </p>
      )}
      {page.droppedEntries > 0 && (
        <p className="text-sm text-muted-foreground">
          {t("droppedRunEntries")}: {page.droppedEntries}
        </p>
      )}
      {page.diagnostics.length > 0 && (
        <p className="text-sm text-muted-foreground">{page.diagnostics.join("; ")}</p>
      )}

      {executionId ? (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex flex-wrap items-center gap-3">
              {selectedExecution ? (
                <StatusBadge status={selectedExecution.status} />
              ) : (
                <span className="text-base">{t("executionNotFound")}</span>
              )}
              <span className="font-mono text-sm text-muted-foreground">{executionId}</span>
            </CardTitle>
            {selectedExecution && isExecutionRunning(selectedExecution.status) && (
              <Button
                type="button"
                variant="destructive"
                disabled={canceling}
                onClick={() => {
                  setCancelError(null);
                  setAbortDialogOpen(true);
                }}
              >
                <Square aria-hidden="true" />
                {canceling ? t("cancelingExecution") : t("cancelExecution")}
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-5">
            {cancelError && <p role="alert" className="text-sm text-destructive">{cancelError}</p>}
            {pollError && <p role="alert" className="text-sm text-destructive">{pollError}</p>}
            {trackingTimedOut && (
              <p role="status" className="text-sm text-muted-foreground">{t("executionTrackingTimedOut")}</p>
            )}
            {selectedExecution ? (
              <>
                <dl className="grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("executionStartedAt")}</dt>
                    <dd className="mt-1 text-sm">{displayDate(selectedExecution.startedAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">{t("executionDuration")}</dt>
                    <dd className="mt-1 text-sm">
                      {formatDuration(
                        selectedExecution.startedAt,
                        selectedExecution.completedAt ??
                          (isExecutionRunning(selectedExecution.status) ? currentTime : null),
                      ) ?? "—"}
                    </dd>
                  </div>
                </dl>
                <section className="space-y-3">
                  <h3 className="font-semibold">{t("actionResultsTitle")}</h3>
                  {selectedExecution.actions === null || selectedExecution.actions.length === 0 ? (
                    <p className="text-sm text-muted-foreground">{t("noActionResults")}</p>
                  ) : (
                    <div className="space-y-3">
                      {selectedExecution.actions.map((action, index) => {
                        const result = action.resultText === null
                          ? null
                          : formatResult(redactResultText(action.resultText));
                        return (
                          <article key={`${index}-${action.name ?? "action"}`} className="rounded-lg border border-border p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h4 className="font-medium">{action.name ?? "—"}</h4>
                              <StatusBadge status={action.status ?? "—"} />
                            </div>
                            <p className="mt-2 text-sm text-muted-foreground">
                              {displayDate(action.startedAt)}
                              {action.completedAt !== null && ` – ${displayDate(action.completedAt)}`}
                            </p>
                            {result !== null && (
                              <div className="mt-3">
                                {result.truncated && (
                                  <p className="mb-1 text-xs text-muted-foreground">{t("executionResultTruncated")}</p>
                                )}
                                <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted p-3 text-xs">
                                  {result.text}
                                </pre>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{t("executionNotFound")}</p>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{t("executionHistoryTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            {page.executions.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">{t("noExecutions")}</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("executionStartedAt")}</TableHead>
                    <TableHead>{t("executionDuration")}</TableHead>
                    <TableHead>{t("executionStatus")}</TableHead>
                    <TableHead>{t("executionActions")}</TableHead>
                    <TableHead className="text-right">{t("actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((execution) => (
                    <TableRow key={execution.executionId}>
                      <TableCell className="whitespace-nowrap">
                        {displayDate(execution.startedAt)}
                      </TableCell>
                      <TableCell>
                        {formatDuration(
                          execution.startedAt,
                          execution.completedAt ??
                            (isExecutionRunning(execution.status) ? currentTime : null),
                        ) ?? "—"}
                      </TableCell>
                      <TableCell><StatusBadge status={execution.status} /></TableCell>
                      <TableCell>{execution.actions?.length ?? "—"}</TableCell>
                      <TableCell className="text-right">
                        <Link
                          href={`/workflows/${encodeURIComponent(workflowId)}/executions/${encodeURIComponent(execution.executionId)}`}
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          {t("viewExecution")}
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      <WorkflowDialog
        open={runDialogOpen}
        labelledBy="run-workflow-title"
        onOpenChange={(open) => {
          if (!running) {
            setRunDialogOpen(open);
          }
        }}
      >
        <form onSubmit={(event) => void runWorkflow(event)}>
          <div className="space-y-2 border-b border-border p-6">
            <h2 id="run-workflow-title" className="text-lg font-semibold">{t("runWorkflowTitle")}</h2>
            <p className="text-sm text-muted-foreground">{t("runWorkflowConfirmation")}</p>
            <p className="break-all font-medium">{page.workflowName}</p>
          </div>
          <div className="space-y-2 p-6">
            <label htmlFor="execution-argument" className="text-sm font-medium">
              {t("executionArgumentLabel")}
            </label>
            <textarea
              id="execution-argument"
              className="min-h-36 w-full rounded-lg border border-input bg-background p-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={argumentJson}
              maxLength={10240}
              onChange={(event) => {
                setArgumentJson(event.target.value);
                setRunError(null);
              }}
              placeholder='{"key":"value"}'
              aria-describedby="execution-argument-help"
            />
            <p id="execution-argument-help" className="text-xs text-muted-foreground">
              {t("executionArgumentHelp")}
            </p>
            {runError && <p role="alert" className="text-sm text-destructive">{runError}</p>}
          </div>
          <div className="flex justify-end gap-2 border-t border-border p-4">
            <Button
              type="button"
              variant="outline"
              autoFocus
              disabled={running}
              onClick={() => setRunDialogOpen(false)}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={running}>
              <Play aria-hidden="true" />
              {running ? t("startingWorkflow") : t("runWorkflow")}
            </Button>
          </div>
        </form>
      </WorkflowDialog>
      <WorkflowDialog
        open={abortDialogOpen}
        labelledBy="abort-execution-title"
        onOpenChange={(open) => {
          if (!canceling) {
            setAbortDialogOpen(open);
          }
        }}
      >
        <div className="space-y-2 border-b border-border p-6">
          <h2 id="abort-execution-title" className="text-lg font-semibold">
            {t("executionAbortTitle")}
          </h2>
          <p className="text-sm text-muted-foreground">{page.workflowName}</p>
          <p className="break-all font-mono text-sm">{executionId}</p>
          <p className="text-sm text-destructive">{t("executionAbortWarning")}</p>
        </div>
        <div className="flex justify-end gap-2 border-t border-border p-4">
          <Button
            type="button"
            variant="outline"
            autoFocus
            disabled={canceling}
            onClick={() => setAbortDialogOpen(false)}
          >
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={canceling}
            onClick={() => {
              setAbortDialogOpen(false);
              void cancelExecution();
            }}
          >
            <Square aria-hidden="true" />
            {canceling ? t("cancelingExecution") : t("cancelExecution")}
          </Button>
        </div>
      </WorkflowDialog>
    </div>
  );
}

function replaceExecution(
  executions: WorkflowExecution[],
  updated: WorkflowExecution,
): WorkflowExecution[] {
  const index = executions.findIndex((entry) => entry.executionId === updated.executionId);
  if (index === -1) {
    return [updated, ...executions].slice(0, 50);
  }
  return executions.map((entry, currentIndex) => (currentIndex === index ? updated : entry));
}
