"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ApprovalsFormatError,
  ApprovalsUnauthorizedError,
  parseApprovalWorkflows,
  parseWaitingApprovals,
  type WaitingApproval,
} from "@/lib/approvals";
import { fetchApiPayload, getApiMessage } from "@/lib/api";
import { getWorkflowTimestamp } from "@/lib/workflows";
import { useLocale } from "@/lib/i18n";

type PendingDecision = {
  approval: WaitingApproval;
  answer: boolean;
};

type ApprovalState =
  | { status: "loading" }
  | {
      status: "ready";
      approvals: WaitingApproval[];
      unreadableWorkflows: number;
      diagnostics: string[];
    }
  | { status: "error"; kind: "load" | "format" };

async function loadApprovals(): Promise<{
  approvals: WaitingApproval[];
  unreadableWorkflows: number;
  diagnostics: string[];
}> {
  const workflowResponse = await fetchApiPayload("/api/v1/workflows", { method: "GET" });
  if (workflowResponse.response.status === 401) {
    throw new ApprovalsUnauthorizedError();
  }
  if (!workflowResponse.response.ok) {
    throw new Error("Unable to load workflows.");
  }

  const parsedWorkflows = parseApprovalWorkflows(workflowResponse.payload);
  const workflows = parsedWorkflows.workflows;
  const approvalsByWorkflow: WaitingApproval[][] = Array.from(
    { length: workflows.length },
    () => [],
  );
  let nextIndex = 0;
  let unreadableWorkflows = parsedWorkflows.unreadableWorkflows;
  const diagnostics: string[] = [];
  let stopped = false;
  let failure: Error | null = null;

  async function worker() {
    while (!stopped) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= workflows.length) {
        return;
      }
      const workflow = workflows[index];
      try {
        const { response, payload } = await fetchApiPayload(
          `/api/v2/workflows/${encodeURIComponent(workflow.id)}/executions`,
          { method: "GET" },
        );
        if (response.status === 401) {
          throw new ApprovalsUnauthorizedError();
        }
        if (!response.ok) {
          throw new Error("Unable to load executions.");
        }
        const parsed = parseWaitingApprovals(payload, workflow);
        if (parsed.unreadable) {
          unreadableWorkflows += 1;
          diagnostics.push(...parsed.diagnostics);
          continue;
        }
        approvalsByWorkflow[index] = parsed.approvals;
      } catch (error) {
        if (error instanceof ApprovalsUnauthorizedError) {
          stopped = true;
          failure = error;
        } else {
          unreadableWorkflows += 1;
        }
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(3, workflows.length) }, () => worker()),
  );
  if (failure) {
    throw failure;
  }
  return {
    approvals: approvalsByWorkflow.flat(),
    unreadableWorkflows,
    diagnostics,
  };
}

function formatStartedAt(value: string | number | null, locale: string) {
  const timestamp = getWorkflowTimestamp(value ?? undefined);
  if (timestamp === null) {
    return "—";
  }
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(timestamp);
}

export function ApprovalsPage() {
  const router = useRouter();
  const { locale, t } = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<ApprovalState>({ status: "loading" });
  const [pendingDecision, setPendingDecision] = useState<PendingDecision | null>(null);
  const [note, setNote] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNeedsLegacyHint, setActionNeedsLegacyHint] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  async function submitDecision() {
    if (!pendingDecision || actionLoading) {
      return;
    }

    const { approval, answer } = pendingDecision;
    const query = new URLSearchParams({
      reference_execution: approval.executionId,
      answer: String(answer),
    });
    if (approval.authorization) {
      query.set("authorization", approval.authorization);
    }
    if (note.trim()) {
      query.set("note", note.trim().slice(0, 300));
    }

    setActionLoading(true);
    setActionError(null);
    try {
      const { response, payload } = await fetchApiPayload(
        `/api/v1/workflows/${encodeURIComponent(approval.workflowId)}/run?${query.toString()}`,
        { method: "GET" },
      );
      const payloadRecord =
        typeof payload === "object" && payload !== null && !Array.isArray(payload)
          ? (payload as Record<string, unknown>)
          : null;
      const responseMessage = getApiMessage(payloadRecord);
      let safeResponseMessage = responseMessage;
      if (safeResponseMessage && approval.authorization) {
        const encodedAuthorization = new URLSearchParams({
          authorization: approval.authorization,
        })
          .toString()
          .slice("authorization=".length);
        for (const marker of [
          approval.authorization,
          encodedAuthorization,
        ]) {
          safeResponseMessage = safeResponseMessage.split(marker).join("[redacted]");
        }
      }
      if (
        response.status === 401 ||
        response.status === 403 ||
        !response.ok ||
        payloadRecord?.success === false
      ) {
        setActionNeedsLegacyHint(
          !approval.authorization &&
            (response.status === 401 || response.status === 403),
        );
        setActionError(
          safeResponseMessage ??
            (response.status === 401 || response.status === 403
              ? t("approvalAuthorizationError")
              : t("approvalActionError")),
        );
        return;
      }

      setState((current) => {
        if (current.status !== "ready") {
          return current;
        }
        return {
          ...current,
          approvals: current.approvals.map((entry) =>
            entry.workflowId === approval.workflowId &&
            entry.executionId === approval.executionId
              ? { ...entry, authorization: null }
              : entry,
          ),
        };
      });
      setPendingDecision(null);
      setNote("");
      setState({ status: "loading" });
      setAttempt((value) => value + 1);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t("approvalActionError"));
    } finally {
      setActionLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const result = await loadApprovals();
        if (active) {
          setState({ status: "ready", ...result });
        }
      } catch (error) {
        if (error instanceof ApprovalsUnauthorizedError) {
          router.replace("/login");
          return;
        }
        if (active) {
          setState({
            status: "error",
            kind: error instanceof ApprovalsFormatError ? "format" : "load",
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
        <h2 className="text-2xl font-semibold tracking-tight">{t("approvalsTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("approvalsDescription")}</p>
      </div>
      <p className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-muted-foreground">
        {t("approvalsReadOnlyNote")}
      </p>

      {state.status === "loading" && (
        <p role="status" className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          {t("approvalsLoading")}
        </p>
      )}
      {state.status === "error" && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-card p-6">
          <p className="text-sm text-destructive">
            {state.kind === "format" ? t("approvalsFormatError") : t("approvalsLoadError")}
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
      {state.status === "ready" && (
        <>
          {state.unreadableWorkflows > 0 && (
            <p className="text-sm text-muted-foreground">
              {t("unreadableWorkflows").replace("{count}", String(state.unreadableWorkflows))}
            </p>
          )}
          {state.diagnostics.length > 0 && (
            <p className="text-sm text-muted-foreground">{state.diagnostics.join("; ")}</p>
          )}
          <Card>
            <CardHeader>
              <CardTitle>{t("approvalsTitle")}</CardTitle>
              <CardDescription>{state.approvals.length}</CardDescription>
            </CardHeader>
            <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("approvalWorkflow")}</TableHead>
                  <TableHead>{t("approvalExecutionId")}</TableHead>
                  <TableHead>{t("approvalStartedAt")}</TableHead>
                  <TableHead>{t("actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {state.approvals.length ? (
                  state.approvals.map((approval) => (
                    <TableRow key={`${approval.workflowId}-${approval.executionId}`}>
                      <TableCell className="max-w-[220px] truncate">{approval.workflowName.slice(0, 80)}</TableCell>
                      <TableCell className="max-w-[220px] truncate font-mono">
                        {approval.executionId.slice(0, 80)}
                      </TableCell>
                      <TableCell>{formatStartedAt(approval.startedAt, locale)}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            prefetch={false}
                            className="font-medium text-primary underline-offset-4 hover:underline"
                            href={`/workflows/${encodeURIComponent(approval.workflowId)}/executions/${encodeURIComponent(approval.executionId)}`}
                          >
                            {t("approvalDetails")}
                          </Link>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => {
                              setActionError(null);
                              setActionNeedsLegacyHint(false);
                              setNote("");
                              setPendingDecision({ approval, answer: true });
                            }}
                          >
                            {t("approvalAccept")}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              setActionError(null);
                              setActionNeedsLegacyHint(false);
                              setNote("");
                              setPendingDecision({ approval, answer: false });
                            }}
                          >
                            {t("approvalReject")}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                      {t("noApprovals")}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            </CardContent>
          </Card>
        </>
      )}
      {pendingDecision && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="approval-confirm-title"
            aria-describedby="approval-confirm-description"
            className="w-full max-w-lg space-y-4 rounded-xl border border-border bg-background p-6 shadow-xl"
          >
            <div>
              <h3 id="approval-confirm-title" className="text-lg font-semibold">
                {pendingDecision.answer ? t("approvalAcceptTitle") : t("approvalRejectTitle")}
              </h3>
              <p id="approval-confirm-description" className="mt-2 text-sm text-muted-foreground">
                {pendingDecision.approval.workflowName}
              </p>
            </div>
            <p className="break-all text-sm">
              <span className="font-medium">{t("approvalExecutionId")}: </span>
              <span className="font-mono">{pendingDecision.approval.executionId}</span>
            </p>
            <div className="space-y-1">
              <p className="text-sm font-medium">{t("approvalQuestion")}</p>
              <p className="max-h-32 overflow-y-auto whitespace-pre-wrap rounded-md border border-border p-3 text-sm">
                {pendingDecision.approval.question || t("approvalNoQuestion")}
              </p>
            </div>
            <label className="block space-y-1 text-sm font-medium" htmlFor="approval-note">
              {t("approvalNote")}
              <textarea
                id="approval-note"
                value={note}
                maxLength={300}
                rows={3}
                disabled={actionLoading}
                onChange={(event) => setNote(event.target.value)}
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
              />
            </label>
            {actionError && (
              <div role="alert" className="space-y-2 text-sm text-destructive">
                <p>{actionError}</p>
                {actionNeedsLegacyHint && (
                  <p>
                    {t("approvalLegacyHint")}{" "}
                    <a
                      className="font-medium underline"
                      href={`/workflows/${encodeURIComponent(pendingDecision.approval.workflowId)}/run?reference_execution=${encodeURIComponent(pendingDecision.approval.executionId)}`}
                    >
                      {t("approvalLegacyLink")}
                    </a>
                  </p>
                )}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={actionLoading}
                onClick={() => {
                  setPendingDecision(null);
                  setActionError(null);
                  setActionNeedsLegacyHint(false);
                }}
              >
                {t("cancel")}
              </Button>
              <Button
                type="button"
                variant={pendingDecision.answer ? "default" : "destructive"}
                disabled={actionLoading}
                onClick={() => void submitDecision()}
              >
                {actionLoading
                  ? t("approvalSubmitting")
                  : pendingDecision.answer
                    ? t("approvalAccept")
                    : t("approvalReject")}
              </Button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
