import { parseExecutionList } from "@/lib/executions";

export type ApprovalWorkflow = {
  id: string;
  name: string;
};

export type WaitingApproval = {
  workflowId: string;
  workflowName: string;
  executionId: string;
  startedAt: string | number | null;
  authorization: string | null;
  question: string | null;
};

export class ApprovalsFormatError extends Error {}
export class ApprovalsUnauthorizedError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseApprovalWorkflows(value: unknown) {
  if (!Array.isArray(value)) {
    throw new ApprovalsFormatError();
  }

  const workflows: ApprovalWorkflow[] = [];
  let unreadableWorkflows = 0;
  for (const entry of value.slice(0, 20)) {
    if (
      !isRecord(entry) ||
      typeof entry.id !== "string" ||
      !/^[A-Za-z0-9_-]{8,64}$/.test(entry.id) ||
      typeof entry.name !== "string"
    ) {
      unreadableWorkflows += 1;
      continue;
    }
    const name = entry.name.trim().slice(0, 120);
    if (name) {
      workflows.push({ id: entry.id, name });
    } else {
      unreadableWorkflows += 1;
    }
  }
  return { workflows, unreadableWorkflows };
}

export function parseWaitingApprovals(
  value: unknown,
  workflow: ApprovalWorkflow,
) {
  const parsed = parseExecutionList(value, {
    includeResultText: false,
    includeAuthorization: true,
    includeWaitingQuestion: true,
  });
  const unreadable = parsed.droppedEntries > 0 || parsed.diagnostics.length > 0;
  const approvals: WaitingApproval[] = [];
  if (!unreadable) {
    for (const execution of parsed.executions) {
      const waitingOnExecution = execution.status === "WAITING";
      const waitingOnAction = execution.actions?.some((action) => action.status === "WAITING") ?? false;
      if (!waitingOnExecution && !waitingOnAction) {
        continue;
      }
      approvals.push({
        workflowId: workflow.id,
        workflowName: workflow.name,
        executionId: execution.executionId,
        startedAt: execution.startedAt,
        authorization: execution.authorization,
        question:
          execution.actions?.find(
            (action) => action.status === "WAITING" && action.waitingQuestion,
          )?.waitingQuestion ?? null,
      });
    }
  }
  return {
    approvals,
    unreadable,
    diagnostics: parsed.diagnostics,
  };
}
