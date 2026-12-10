"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fetchApiPayload } from "@/lib/api";
import { useLocale } from "@/lib/i18n";
import { parseTriggers, TriggersFormatError, type TriggerRow } from "@/lib/triggers";

type TriggerState =
  | { status: "loading" }
  | {
      status: "ready";
      webhooks: TriggerRow[];
      schedules: TriggerRow[];
      droppedWebhooks: number;
      droppedSchedules: number;
      diagnostics: string[];
    }
  | { status: "error"; kind: "load" | "format" };

function displayText(value: string) {
  return value ? value.slice(0, 80) : "—";
}

function TriggerTable({
  rows,
  columns,
  emptyText,
}: {
  rows: TriggerRow[];
  columns: Array<{ key: keyof TriggerRow; label: string }>;
  emptyText: string;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {columns.map(({ key, label }) => (
            <TableHead key={key}>{label}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length ? (
          rows.map((row, index) => (
            <TableRow key={`${row.name}-${index}`}>
              {columns.map(({ key }) => (
                <TableCell key={key} className="max-w-[240px] truncate">
                    {displayText(
                      key === "maskedUrl"
                        ? row.maskedUrl ?? ""
                        : typeof row[key] === "string"
                          ? row[key]
                          : "",
                    )}
                </TableCell>
              ))}
            </TableRow>
          ))
        ) : (
          <TableRow>
            <TableCell colSpan={columns.length} className="py-8 text-center text-muted-foreground">
              {emptyText}
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}

export function TriggersPage() {
  const router = useRouter();
  const { t } = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<TriggerState>({ status: "loading" });

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const { response, payload } = await fetchApiPayload("/api/v1/triggers", { method: "GET" });
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        if (!response.ok) {
          if (active) {
            setState({ status: "error", kind: "load" });
          }
          return;
        }
        const parsed = parseTriggers(payload);
        if (active) {
          setState({ status: "ready", ...parsed });
        }
      } catch (error) {
        if (active) {
          setState({
            status: "error",
            kind: error instanceof TriggersFormatError ? "format" : "load",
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
        <h2 className="text-2xl font-semibold tracking-tight">{t("triggersTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("triggersDescription")}</p>
      </div>

      {state.status === "loading" && (
        <p role="status" className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          {t("triggersLoading")}
        </p>
      )}
      {state.status === "error" && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-card p-6">
          <p className="text-sm text-destructive">
            {state.kind === "format" ? t("triggerFormatError") : t("triggerLoadError")}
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
          {(state.droppedWebhooks > 0 || state.droppedSchedules > 0) && (
            <p className="text-xs text-muted-foreground">
              {t("droppedTriggerEntries")}: {state.droppedWebhooks + state.droppedSchedules}
            </p>
          )}
          {state.diagnostics.length > 0 && (
            <p className="text-xs text-muted-foreground">{state.diagnostics.join("; ")}</p>
          )}
          <Card>
            <CardHeader>
              <CardTitle>{t("webhooksTitle")}</CardTitle>
              <CardDescription>{t("triggerUrl")}</CardDescription>
            </CardHeader>
            <CardContent>
              <TriggerTable
                rows={state.webhooks}
                emptyText={t("noWebhooks")}
                columns={[
                  { key: "name", label: t("triggerName") },
                  { key: "workflow", label: t("triggerWorkflow") },
                  { key: "environment", label: t("triggerEnvironment") },
                  { key: "status", label: t("triggerStatus") },
                  { key: "maskedUrl", label: t("triggerUrl") },
                ]}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t("schedulesTitle")}</CardTitle>
              <CardDescription>{t("triggerFrequency")}</CardDescription>
            </CardHeader>
            <CardContent>
              <TriggerTable
                rows={state.schedules}
                emptyText={t("noSchedules")}
                columns={[
                  { key: "name", label: t("triggerName") },
                  { key: "workflow", label: t("triggerWorkflow") },
                  { key: "frequency", label: t("triggerFrequency") },
                  { key: "status", label: t("triggerStatus") },
                ]}
              />
            </CardContent>
          </Card>
        </>
      )}
    </section>
  );
}
