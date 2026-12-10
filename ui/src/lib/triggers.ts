export type TriggerRow = {
  name: string;
  workflow: string;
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

function parseRows(value: unknown, key: "webhooks" | "schedules") {
  if (!isRecord(value)) {
    throw new TriggersFormatError();
  }

  const entries = value[key];
  if (entries === undefined || entries === null) {
    return { rows: [] as TriggerRow[], droppedEntries: 0 };
  }
  if (!Array.isArray(entries)) {
    return { rows: [] as TriggerRow[], droppedEntries: 1 };
  }

  const rows: TriggerRow[] = [];
  let droppedEntries = 0;
  for (const entry of entries) {
    if (!isRecord(entry)) {
      droppedEntries += 1;
      continue;
    }

    const name = optionalText(entry.name);
    if (!name) {
      droppedEntries += 1;
      continue;
    }

    const workflow = optionalText(entry.workflow_id) || optionalText(entry.workflow);
    const environment = optionalText(entry.environment);
    const status = optionalText(entry.status);
    const row: TriggerRow = {
      name,
      workflow,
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

  return { rows, droppedEntries };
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
  };
}
