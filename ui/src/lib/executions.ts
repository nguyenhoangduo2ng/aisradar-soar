import { describeObjectShape } from "@/lib/shape";

export const EXECUTION_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export type ActionExecution = {
  name: string | null;
  status: string | null;
  startedAt: number | null;
  completedAt: number | null;
  resultText: string | null;
  waitingQuestion: string | null;
};

export type WorkflowExecution = {
  executionId: string;
  status: string;
  authorization: string | null;
  startedAt: number | null;
  completedAt: number | null;
  actions: ActionExecution[] | null;
};

export class ExecutionsFormatError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseTimestamp(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    const timestamp = Math.abs(value) < 100_000_000_000 ? value * 1000 : value;
    return Number.isFinite(new Date(timestamp).getTime()) ? timestamp : null;
  }
  if (typeof value === "string") {
    const timestamp = Date.parse(value);
    return Number.isFinite(timestamp) ? timestamp : null;
  }
  return null;
}

function firstTimestamp(
  record: Record<string, unknown>,
  keys: string[],
): number | null {
  for (const key of keys) {
    const value = parseTimestamp(record[key]);
    if (value !== null) {
      return value;
    }
  }
  return null;
}

function resultText(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value === "string") {
    return value;
  }
  const serialized = JSON.stringify(value);
  return serialized ?? String(value);
}

const SENSITIVE_RESULT_KEYS = new Set([
  "password",
  "passwd",
  "secret",
  "token",
  "api_key",
  "apikey",
  "authorization",
  "cookie",
  "private_key",
  "access_token",
  "refresh_token",
]);

function redactJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactJsonValue);
  }
  if (!isRecord(value)) {
    return value;
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, nestedValue]) => [
      key,
      SENSITIVE_RESULT_KEYS.has(key.toLowerCase())
        ? "[REDACTED]"
        : redactJsonValue(nestedValue),
    ]),
  );
}

export function redactResultText(text: string): string {
  let value: unknown;
  try {
    value = JSON.parse(text) as unknown;
  } catch (error) {
    if (error instanceof SyntaxError) {
      return text;
    }
    throw error;
  }
  return JSON.stringify(redactJsonValue(value)) ?? text;
}

function waitingQuestion(value: unknown): string | null {
  let result = value;
  if (typeof result === "string") {
    try {
      result = JSON.parse(result) as unknown;
    } catch (error) {
      if (!(error instanceof SyntaxError)) {
        throw error;
      }
      return null;
    }
  }
  if (!isRecord(result) || typeof result.information !== "string") {
    return null;
  }
  return result.information.trim().slice(0, 500) || null;
}

function parseAction(
  value: unknown,
  includeResultText: boolean,
  includeWaitingQuestion: boolean,
): ActionExecution {
  if (!isRecord(value)) {
    return {
      name: null,
      status: null,
      startedAt: null,
      completedAt: null,
      resultText: includeResultText ? resultText(value) : null,
      waitingQuestion: null,
    };
  }

  const action = isRecord(value.action) ? value.action : null;
  const nameCandidates = [
    value.name,
    value.action_name,
    value.app_name,
    action?.name,
  ];
  const name = nameCandidates.find((candidate): candidate is string => typeof candidate === "string");

  const status = typeof value.status === "string" ? value.status : null;
  return {
    name: name ?? null,
    status,
    startedAt: firstTimestamp(value, ["started_at", "start_time"]),
    completedAt: firstTimestamp(value, ["completed_at", "finished_at", "end_time"]),
    resultText: includeResultText ? resultText(value.result) : null,
    waitingQuestion:
      includeWaitingQuestion && status === "WAITING"
        ? waitingQuestion(value.result)
        : null,
  };
}

export function parseExecutionList(
  value: unknown,
  options: {
    includeResultText?: boolean;
    includeAuthorization?: boolean;
    includeWaitingQuestion?: boolean;
  } = {},
) {
  const includeResultText = options.includeResultText ?? true;
  const includeAuthorization = options.includeAuthorization ?? false;
  const includeWaitingQuestion = options.includeWaitingQuestion ?? false;
  let rows: unknown[] | null = Array.isArray(value) ? value : null;
  const diagnostics: string[] = [];

  if (value === null || value === undefined) {
    rows = [];
  } else if (isRecord(value)) {
    for (const key of ["executions", "runs"] as const) {
      const entries = value[key];
      if (Array.isArray(entries)) {
        rows = entries;
        break;
      }
      if (isRecord(entries)) {
        diagnostics.push(describeObjectShape(key, entries));
        rows = [];
        break;
      }
      if (entries !== undefined && entries !== null) {
        throw new ExecutionsFormatError();
      }
      if (key === "runs" && (value.executions === null || value.executions === undefined)) {
        rows = [];
      }
    }
  }

  if (!rows) {
    throw new ExecutionsFormatError();
  }

  let droppedEntries = 0;
  const executions: WorkflowExecution[] = [];
  for (const row of rows) {
    if (
      !isRecord(row) ||
      typeof row.execution_id !== "string" ||
      !EXECUTION_ID_PATTERN.test(row.execution_id) ||
      typeof row.status !== "string"
    ) {
      droppedEntries += 1;
      continue;
    }

    executions.push({
      executionId: row.execution_id,
      status: row.status,
      authorization:
        includeAuthorization && typeof row.authorization === "string"
          ? row.authorization
          : null,
      startedAt: firstTimestamp(row, ["started_at", "start_time", "created_at"]),
      completedAt: firstTimestamp(row, ["completed_at", "finished_at", "end_time"]),
      actions: Array.isArray(row.results)
        ? row.results.map((action) =>
            parseAction(action, includeResultText, includeWaitingQuestion),
          )
        : null,
    });
  }

  executions.sort((left, right) => {
    if (left.startedAt === null) {
      return right.startedAt === null ? 0 : 1;
    }
    if (right.startedAt === null) {
      return -1;
    }
    return right.startedAt - left.startedAt;
  });

  return { executions: executions.slice(0, 50), droppedEntries, diagnostics };
}

const ACTIVE_STATUSES = new Set([
  "EXECUTING",
  "RUNNING",
  "WAITING",
  "PENDING",
  "STARTED",
  "IN_PROGRESS",
]);

export function isExecutionRunning(status: string): boolean {
  return ACTIVE_STATUSES.has(status.toUpperCase());
}

export function formatDuration(startedAt: number | null, completedAt: number | null): string | null {
  if (startedAt === null || completedAt === null || completedAt < startedAt) {
    return null;
  }
  const seconds = Math.floor((completedAt - startedAt) / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes > 0 ? `${minutes}m ${remainder}s` : `${remainder}s`;
}
