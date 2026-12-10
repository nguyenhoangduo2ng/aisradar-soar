export type ApprovalWorkflow = {
  id: string;
  name: string;
};

export type WaitingApproval = {
  workflowId: string;
  workflowName: string;
  executionId: string;
  startedAt: string | number | null;
};

export class ApprovalsFormatError extends Error {}
export class ApprovalsUnauthorizedError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseApprovalWorkflows(value: unknown): ApprovalWorkflow[] {
  if (!Array.isArray(value)) {
    throw new ApprovalsFormatError();
  }

  const workflows: ApprovalWorkflow[] = [];
  for (const entry of value.slice(0, 20)) {
    if (
      !isRecord(entry) ||
      typeof entry.id !== "string" ||
      !/^[A-Za-z0-9_-]{8,64}$/.test(entry.id) ||
      typeof entry.name !== "string"
    ) {
      continue;
    }
    const name = entry.name.trim().slice(0, 120);
    if (name) {
      workflows.push({ id: entry.id, name });
    }
  }
  return workflows;
}

export function parseWaitingApprovals(
  value: unknown,
  workflow: ApprovalWorkflow,
): WaitingApproval[] {
  if (!Array.isArray(value)) {
    throw new ApprovalsFormatError();
  }

  const approvals: WaitingApproval[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) {
      continue;
    }
    const executionId = typeof entry.execution_id === "string" ? entry.execution_id.trim() : "";
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(executionId)) {
      continue;
    }

    const waitingOnExecution = entry.status === "WAITING";
    const waitingOnAction =
      Array.isArray(entry.results) &&
      entry.results.some((result) => isRecord(result) && result.status === "WAITING");
    if (!waitingOnExecution && !waitingOnAction) {
      continue;
    }

    const startedAt =
      typeof entry.started_at === "string" ||
      (typeof entry.started_at === "number" && Number.isFinite(entry.started_at))
        ? entry.started_at
        : null;
    approvals.push({
      workflowId: workflow.id,
      workflowName: workflow.name,
      executionId,
      startedAt,
    });
  }
  return approvals;
}
