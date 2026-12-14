export type WorkflowRecord = {
  id: string;
  name: string;
  status?: string;
  tags?: string[];
  updatedAt?: string | number;
};

export const WORKFLOW_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export type WorkflowTagsValidationError = "empty" | "duplicate";

export function parseWorkflowTags(
  tagsText: string,
  locale: string,
): { tags: string[]; error?: never } | { tags?: never; error: WorkflowTagsValidationError } {
  const tags = tagsText === "" ? [] : tagsText.split(/\r?\n/).map((tag) => tag.trim());
  if (tags.some((tag) => !tag)) {
    return { error: "empty" };
  }

  const normalizedTags = tags.map((tag) => tag.toLocaleLowerCase(locale));
  if (new Set(normalizedTags).size !== normalizedTags.length) {
    return { error: "duplicate" };
  }

  return { tags };
}

export class WorkflowsFormatError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseWorkflows(value: unknown) {
  if (!Array.isArray(value)) {
    throw new WorkflowsFormatError();
  }

  const workflows: WorkflowRecord[] = [];
  let droppedEntries = 0;

  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.id !== "string" || typeof entry.name !== "string") {
      droppedEntries += 1;
      continue;
    }

    const workflow: WorkflowRecord = {
      id: entry.id,
      name: entry.name,
    };
    if (typeof entry.status === "string") {
      workflow.status = entry.status;
    }
    if (Array.isArray(entry.tags) && entry.tags.every((tag) => typeof tag === "string")) {
      workflow.tags = entry.tags;
    }
    if (
      typeof entry.updated_at === "string" ||
      (typeof entry.updated_at === "number" && Number.isFinite(entry.updated_at))
    ) {
      workflow.updatedAt = entry.updated_at;
    }
    workflows.push(workflow);
  }

  return { workflows, droppedEntries };
}

export function getWorkflowTimestamp(value: string | number | undefined): number | null {
  if (typeof value === "number") {
    const timestamp = Math.abs(value) < 100_000_000_000 ? value * 1000 : value;
    return Number.isFinite(new Date(timestamp).getTime()) ? timestamp : null;
  }
  if (typeof value === "string") {
    const timestamp = Date.parse(value);
    return Number.isFinite(timestamp) ? timestamp : null;
  }
  return null;
}

export function getLegacyEditorUrl(id: string): string | null {
  if (!WORKFLOW_ID_PATTERN.test(id)) {
    return null;
  }

  const configuredUrl = process.env.NEXT_PUBLIC_LEGACY_EDITOR_URL ?? "";
  if (!configuredUrl) {
    return null;
  }

  try {
    const url = new URL(configuredUrl);
    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username.length > 0 ||
      url.password.length > 0
    ) {
      return null;
    }
    const basePath = url.pathname === "/" ? "" : url.pathname.replace(/\/+$/, "");
    return `${url.origin}${basePath}/workflows/${encodeURIComponent(id)}`;
  } catch {
    return null;
  }
}
