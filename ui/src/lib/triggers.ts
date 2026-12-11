import { describeObjectShape } from "@/lib/shape";

export type TriggerRow = {
  name: string;
  id: string | null;
  workflow: string;
  workflowId: string | null;
  environment: string;
  status: string;
  maskedUrl?: string;
  frequency: string;
};

export class TriggersFormatError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalText(value: unknown, limit = 120): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function getMaskedUrl(value: unknown): string | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const info = isRecord(value.info) ? value.info : null;
  const url = typeof info?.url === "string"
    ? info.url
    : typeof value.url === "string"
      ? value.url
      : "";
  return url ? `…${url.slice(-4)}` : undefined;
}

function parseRows(value: Record<string, unknown>, key: "webhooks" | "schedules") {
  const entries = value[key];
  if (entries === undefined || entries === null) {
    return { rows: [] as TriggerRow[], droppedEntries: 0, diagnostic: null };
  }
  if (isRecord(entries)) {
    return {
      rows: [] as TriggerRow[],
      droppedEntries: 0,
      diagnostic: describeObjectShape(key, entries),
    };
  }
  if (!Array.isArray(entries)) {
    return { rows: [] as TriggerRow[], droppedEntries: 1, diagnostic: null };
  }

  const rows: TriggerRow[] = [];
  let droppedEntries = 0;
  for (const entry of entries) {
    if (!isRecord(entry)) {
      droppedEntries += 1;
      continue;
    }

    const name = optionalText(entry.name) || optionalText(entry.id);
    if (!name) {
      droppedEntries += 1;
      continue;
    }

    const workflow = optionalText(entry.workflow_id) || optionalText(entry.workflow);
    const id = optionalText(entry.id);
    const workflowId = optionalText(entry.workflow_id) || optionalText(entry.workflow);
    const environment = optionalText(entry.environment);
    const status = optionalText(entry.status);
    const row: TriggerRow = {
      name,
      id: /^[A-Za-z0-9_-]{8,64}$/.test(id) ? id : null,
      workflow,
      workflowId: /^[A-Za-z0-9_-]{8,64}$/.test(workflowId) ? workflowId : null,
      environment,
      status,
      frequency: "",
    };

    if (key === "webhooks") {
      row.maskedUrl = getMaskedUrl(entry);
    } else {
      const frequency = optionalText(entry.frequency);
      if (frequency) {
        row.frequency = /^\d+$/.test(frequency) ? `${frequency} s` : frequency;
      } else if (typeof entry.seconds === "number" && Number.isFinite(entry.seconds)) {
        row.frequency = `${entry.seconds} s`;
      }
    }
    rows.push(row);
  }

  return { rows, droppedEntries, diagnostic: null };
}

export function parseTriggers(value: unknown) {
  if (!isRecord(value)) {
    throw new TriggersFormatError();
  }
  const webhooks = parseRows(value, "webhooks");
  const schedules = parseRows(value, "schedules");
  return {
    webhooks: webhooks.rows,
    schedules: schedules.rows,
    droppedWebhooks: webhooks.droppedEntries,
    droppedSchedules: schedules.droppedEntries,
    diagnostics: [webhooks.diagnostic, schedules.diagnostic].filter(
      (diagnostic): diagnostic is string => diagnostic !== null,
    ),
  };
}
