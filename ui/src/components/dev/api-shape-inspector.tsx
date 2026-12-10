"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { fetchApiPayload } from "@/lib/api";
import { dashboardEndpoints } from "@/lib/dashboard-api";
import { useLocale } from "@/lib/i18n";
import { describeObjectShape } from "@/lib/shape";

type ShapeInfo = {
  endpoint: string;
  description: string;
};
type InspectorState =
  | { status: "loading" }
  | { status: "ready"; shapes: ShapeInfo[] }
  | { status: "error" };

const triggersEndpoint = "/api/v1/triggers";
const endpointEntries = [...Object.values(dashboardEndpoints), triggersEndpoint];
const safeShapeFields = [
  "success",
  "key",
  "total",
  "available_keys",
  "entries",
  "value",
  "date",
  "id",
  "name",
  "status",
  "tags",
  "updated_at",
  "workflow_id",
  "workflow",
  "environment",
  "info",
  "url",
  "frequency",
  "seconds",
  "webhooks",
  "schedules",
  "apps",
  "type",
  "description",
  "execution_id",
  "started_at",
  "results",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeFieldTypes(value: unknown, allowedFields: readonly string[] = safeShapeFields) {
  if (!isRecord(value)) {
    return "none";
  }
  const fields = allowedFields
    .filter((field) => Object.hasOwn(value, field))
    .map((field) => `${field}: ${typeof value[field]}`);
  return fields.join("; ") || "none";
}

function describeShape(payload: unknown) {
  if (Array.isArray(payload)) {
    return `typeof: object; item fields: ${safeFieldTypes(payload.find(isRecord))}`;
  }
  if (!isRecord(payload)) {
    return `typeof: ${typeof payload}`;
  }

  const parts = [`typeof: object; fields: ${safeFieldTypes(payload)}`];
  if (Array.isArray(payload.entries)) {
    parts.push(`entries item fields: ${safeFieldTypes(payload.entries.find(isRecord), ["key", "value", "date"])}`);
  }
  return parts.join("; ");
}

function describeTriggersShape(payload: unknown) {
  if (!isRecord(payload)) {
    return `typeof: ${typeof payload}`;
  }

  const parts = [
    `typeof: object; fields: ${safeFieldTypes(payload, ["success", "webhooks", "schedules"])}`,
    "đã ẩn",
  ];
  const collections = [
    {
      key: "webhooks",
      allowed: ["id", "name", "workflow_id", "environment", "status", "info", "url"],
    },
    {
      key: "schedules",
      allowed: ["id", "name", "workflow_id", "environment", "frequency", "seconds", "status"],
    },
  ] as const;

  for (const { key, allowed } of collections) {
    const entries = payload[key];
    if (isRecord(entries)) {
      parts.push(describeObjectShape(key, entries));
      continue;
    }
    if (!Array.isArray(entries)) {
      continue;
    }
    parts.push(
      `${key}: array, độ dài ${entries.length}, typeof phần tử đầu: ${typeof entries[0]}`,
    );
    const entry = entries.find(isRecord);
    if (!entry) {
      continue;
    }
    parts.push(`${key} item fields: ${safeFieldTypes(entry, allowed)}`);
    if (key === "webhooks" && isRecord(entry.info)) {
      parts.push(`webhooks info fields: ${safeFieldTypes(entry.info, ["url"])}`);
    }
  }
  return parts.join("; ");
}

export function ApiShapeInspector() {
  const router = useRouter();
  const { t } = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<InspectorState>({ status: "loading" });

  useEffect(() => {
    let active = true;

    async function inspect() {
      try {
        const responses = await Promise.all(
          endpointEntries.map((endpoint) => fetchApiPayload(endpoint, { method: "GET" })),
        );
        if (responses.some(({ response }) => response.status === 401)) {
          router.replace("/login");
          return;
        }
        if (responses.some(({ response }) => !response.ok)) {
          if (active) {
            setState({ status: "error" });
          }
          return;
        }
        if (active) {
          setState({
            status: "ready",
            shapes: [
              ...responses.map(({ payload }, index) => {
                const endpoint = endpointEntries[index];
                return {
                  endpoint,
                  description:
                    endpoint === triggersEndpoint
                      ? describeTriggersShape(payload)
                      : describeShape(payload),
                };
              }),
            ],
          });
        }
      } catch {
        if (active) {
          setState({ status: "error" });
        }
      }
    }

    void inspect();
    return () => {
      active = false;
    };
  }, [attempt, router]);

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <h1 className="text-2xl font-semibold">{t("apiShapeTitle")}</h1>
      {state.status === "loading" && <p>{t("apiShapeLoading")}</p>}
      {state.status === "error" && (
        <div role="alert">
          <p>{t("apiShapeLoadError")}</p>
          <button
            type="button"
            className="mt-3 rounded-md border border-border px-3 py-2 text-sm"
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
        <ul className="space-y-3">
          {state.shapes.map(({ endpoint, description }) => (
            <li key={endpoint} className="rounded-lg border border-border bg-card p-4">
              <h2 className="font-mono text-sm">{endpoint}</h2>
              <p className="mt-2 break-words text-sm text-muted-foreground">{description}</p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
