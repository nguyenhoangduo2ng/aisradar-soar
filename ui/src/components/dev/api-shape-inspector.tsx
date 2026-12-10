"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { fetchApiPayload } from "@/lib/api";
import { dashboardEndpoints } from "@/lib/dashboard-api";
import { useLocale } from "@/lib/i18n";

type ShapeInfo = {
  endpoint: string;
  description: string;
};
type InspectorState =
  | { status: "loading" }
  | { status: "ready"; shapes: ShapeInfo[] }
  | { status: "error" };

const endpointEntries = Object.values(dashboardEndpoints);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function scalarType(value: unknown) {
  if (value === null) {
    return "null";
  }
  if (Array.isArray(value)) {
    return `array (${value.length})`;
  }
  if (isRecord(value)) {
    return "object";
  }
  return typeof value;
}

function fieldNames(value: unknown) {
  return isRecord(value) ? Object.keys(value).join(", ") || "none" : "none";
}

function describeShape(payload: unknown) {
  if (Array.isArray(payload)) {
    return `array (${payload.length}); item fields: ${fieldNames(payload.find(isRecord))}`;
  }
  if (!isRecord(payload)) {
    return scalarType(payload);
  }

  const fields = Object.entries(payload).map(([field, value]) => {
    if (field === "data") {
      if (Array.isArray(value)) {
        return `${field}: array (${value.length}); item fields: ${fieldNames(value.find(isRecord))}`;
      }
      if (isRecord(value)) {
        const firstRecord = Object.values(value).find(isRecord);
        return `${field}: object; record fields: ${fieldNames(firstRecord)}`;
      }
    }
    if (field === "entries" && Array.isArray(value)) {
      const firstEntry = isRecord(value[0]) ? value[0] : {};
      const entryTypes = ["key", "value", "date"]
        .map((entryField) => `${entryField}: ${typeof firstEntry[entryField]}`)
        .join(", ");
      return `${field}: array (${value.length}); item fields: ${fieldNames(value.find(isRecord))}; entries[0] types: ${entryTypes}`;
    }
    if (Array.isArray(value)) {
      return `${field}: array (${value.length}); item fields: ${fieldNames(value.find(isRecord))}`;
    }
    if (isRecord(value)) {
      return `${field}: object; fields: ${fieldNames(value)}`;
    }
    return `${field}: ${scalarType(value)}`;
  });

  return `object; ${fields.join("; ") || "fields: none"}`;
}

function describeWorkflowFieldTypes(payload: unknown) {
  if (!Array.isArray(payload) || !isRecord(payload[0])) {
    return "workflows[0]: unavailable";
  }

  const fieldTypes = Object.entries(payload[0]).map(
    ([field, value]) => `${field}: ${typeof value}`,
  );
  return `workflows[0] field types: ${fieldTypes.join("; ") || "none"}`;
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
          endpointEntries.map((endpoint) => fetchApiPayload(endpoint)),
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
            shapes: responses.map(({ payload }, index) => {
              const endpoint = endpointEntries[index];
              return {
                endpoint,
                description:
                  endpoint === dashboardEndpoints.workflows
                    ? `${describeShape(payload)}; ${describeWorkflowFieldTypes(payload)}`
                    : describeShape(payload),
              };
            }),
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
