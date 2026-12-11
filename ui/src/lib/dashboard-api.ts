export const dashboardEndpoints = {
  executions: "/api/v1/stats/workflow_executions",
  successfulExecutions: "/api/v1/stats/workflow_executions_success",
  workflows: "/api/v1/workflows",
  apps: "/api/v1/apps",
} as const;

export type ExecutionEntry = {
  date: number;
  value: number;
};

export class DashboardFormatError extends Error {}

type StatsResponse = {
  success: boolean;
  key: string;
  total: number;
  available_keys: unknown[];
  entries: unknown[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStatsResponse(value: unknown): value is StatsResponse {
  return (
    isRecord(value) &&
    typeof value.success === "boolean" &&
    typeof value.key === "string" &&
    typeof value.total === "number" &&
    Number.isFinite(value.total) &&
    Array.isArray(value.available_keys) &&
    Array.isArray(value.entries)
  );
}

export function parseStatsTotal(value: unknown): number {
  if (!isStatsResponse(value)) {
    throw new DashboardFormatError();
  }
  return value.total;
}

function parseEntryDate(value: unknown): number | null {
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }

  const milliseconds = Math.abs(value) < 100_000_000_000 ? value * 1000 : value;
  return Number.isFinite(new Date(milliseconds).getTime()) ? milliseconds : null;
}

export function parseExecutionEntries(value: unknown) {
  if (!isStatsResponse(value)) {
    throw new DashboardFormatError();
  }

  const entries: ExecutionEntry[] = [];
  let droppedEntries = 0;
  for (const entry of value.entries) {
    if (
      !isRecord(entry) ||
      !("key" in entry) ||
      typeof entry.value !== "number" ||
      !Number.isFinite(entry.value)
    ) {
      droppedEntries += 1;
      continue;
    }

    const date = parseEntryDate(entry.date);
    if (date === null) {
      droppedEntries += 1;
      continue;
    }
    entries.push({ date, value: entry.value });
  }

  return { entries, droppedEntries };
}
