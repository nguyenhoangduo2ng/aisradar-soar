"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ApprovalsFormatError,
  ApprovalsUnauthorizedError,
  parseApprovalWorkflows,
  parseWaitingApprovals,
  type WaitingApproval,
} from "@/lib/approvals";
import { fetchApiPayload } from "@/lib/api";
import { getWorkflowTimestamp } from "@/lib/workflows";
import { useLocale } from "@/lib/i18n";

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
                        <Link
                          prefetch={false}
                          className="font-medium text-primary underline-offset-4 hover:underline"
                          href={`/workflows/${encodeURIComponent(approval.workflowId)}/executions/${encodeURIComponent(approval.executionId)}`}
                        >
                          {t("approvalDetails")}
                        </Link>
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
    </section>
  );
}
