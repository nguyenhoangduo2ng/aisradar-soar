"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Boxes,
  CheckCircle2,
  GitBranch,
  RefreshCw,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocale } from "@/lib/i18n";
import { dashboardEndpoints } from "@/lib/dashboard-api";
import { fetchApiPayload } from "@/lib/api";

type Execution = { timestamp: number };
type DashboardData = {
  executionsTotal: number | null;
  successfulExecutions: number | null;
  workflowCount: number;
  appCount: number;
  executions: Execution[];
};
type RequestState =
  | { status: "loading" }
  | { status: "ready"; data: DashboardData }
  | { status: "error"; reason: "request" | "format" };

class DashboardFormatError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseTotal(value: unknown): number | null {
  if (!isRecord(value)) {
    throw new DashboardFormatError();
  }
  if ("data" in value && !Array.isArray(value.data)) {
    throw new DashboardFormatError();
  }
  if (!("total" in value)) {
    if (!("data" in value)) {
      throw new DashboardFormatError();
    }
    return null;
  }
  if (typeof value.total !== "number" || !Number.isFinite(value.total)) {
    throw new DashboardFormatError();
  }
  return value.total;
}

function parseExecutions(value: unknown): Execution[] {
  if (!isRecord(value)) {
    throw new DashboardFormatError();
  }
  if (!("data" in value)) {
    if (!("total" in value)) {
      throw new DashboardFormatError();
    }
    return [];
  }
  if (!Array.isArray(value.data)) {
    throw new DashboardFormatError();
  }

  return value.data.map((item): Execution => {
    if (
      !isRecord(item) ||
      typeof item.timestamp !== "number" ||
      !Number.isFinite(item.timestamp) ||
      !Number.isFinite(new Date(item.timestamp * 1000).getTime())
    ) {
      throw new DashboardFormatError();
    }
    return { timestamp: item.timestamp };
  });
}

function parseCollection(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value) || !value.every(isRecord)) {
    throw new DashboardFormatError();
  }
  return value;
}

function getDailyExecutions(executions: Execution[], locale: string) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const counts = new Map<string, number>();

  for (const { timestamp } of executions) {
    const date = new Date(timestamp * 1000);
    if (date >= start && date <= now) {
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  if (counts.size === 0) {
    return [];
  }

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    return {
      day: new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric" }).format(date),
      count: counts.get(key) ?? 0,
    };
  });
}

function formatTimestamp(timestamp: number, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp * 1000));
}

function DashboardSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-6" aria-label={label} aria-busy="true">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Card key={index}>
            <CardHeader>
              <Skeleton className="h-4 w-28" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-20" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-36" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-64 w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-40" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-64 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function DashboardPanel() {
  const router = useRouter();
  const { locale, t } = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<RequestState>({ status: "loading" });

  const loadDashboard = useCallback(() => {
    void Promise.all([
      fetchApiPayload(dashboardEndpoints.executions),
      fetchApiPayload(dashboardEndpoints.successfulExecutions),
      fetchApiPayload(dashboardEndpoints.workflows),
      fetchApiPayload(dashboardEndpoints.apps),
    ])
      .then((responses) => {
        if (responses.some(({ response }) => response.status === 401)) {
          router.replace("/login");
          return;
        }
        if (responses.some(({ response }) => !response.ok)) {
          setState({ status: "error", reason: "request" });
          return;
        }

        const [executions, successfulExecutions, workflows, apps] = responses;
        try {
          setState({
            status: "ready",
            data: {
              executionsTotal: parseTotal(executions.payload),
              successfulExecutions: parseTotal(successfulExecutions.payload),
              workflowCount: parseCollection(workflows.payload).length,
              appCount: parseCollection(apps.payload).length,
              executions: parseExecutions(executions.payload),
            },
          });
        } catch (error) {
          setState({
            status: "error",
            reason: error instanceof DashboardFormatError ? "format" : "request",
          });
        }
      })
      .catch(() => {
        setState({ status: "error", reason: "request" });
      });
  }, [router]);

  useEffect(() => {
    void loadDashboard();
  }, [attempt, loadDashboard]);

  const chartData = useMemo(
    () =>
      state.status === "ready"
        ? getDailyExecutions(state.data.executions, locale)
        : [],
    [locale, state],
  );

  if (state.status === "loading") {
    return <DashboardSkeleton label={t("dashboardLoading")} />;
  }

  if (state.status === "error") {
    return (
      <section
        role="alert"
        className="rounded-xl border border-destructive/30 bg-destructive/5 p-6"
      >
        <p className="text-sm font-medium text-destructive">
          {state.reason === "format" ? t("dashboardFormatError") : t("dashboardLoadError")}
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-4"
          onClick={() => {
            setState({ status: "loading" });
            setAttempt((value) => value + 1);
          }}
        >
          <RefreshCw aria-hidden="true" />
          {t("retry")}
        </Button>
      </section>
    );
  }

  const metrics = [
    {
      title: t("metricExecutions"),
      value: state.data.executionsTotal,
      icon: Activity,
    },
    {
      title: t("metricSuccessfulExecutions"),
      value: state.data.successfulExecutions,
      icon: CheckCircle2,
    },
    {
      title: t("metricWorkflows"),
      value: state.data.workflowCount,
      icon: GitBranch,
    },
    {
      title: t("metricApps"),
      value: state.data.appCount,
      icon: Boxes,
    },
  ];

  const latestExecutions = [...state.data.executions]
    .sort((left, right) => right.timestamp - left.timestamp)
    .slice(0, 10);
  const numberFormat = new Intl.NumberFormat(locale);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ title, value, icon: Icon }) => (
          <Card key={title}>
            <CardHeader className="flex grid-cols-[1fr_auto] items-center">
              <CardTitle>{title}</CardTitle>
              <span className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary">
                <Icon aria-hidden="true" className="size-[18px]" />
              </span>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums">
                {value === null ? (
                  <span className="text-sm font-normal text-muted-foreground">{t("noData")}</span>
                ) : (
                  numberFormat.format(value)
                )}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>{t("executionsByDay")}</CardTitle>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <p className="grid h-64 place-items-center text-sm text-muted-foreground">
                {t("noChartData")}
              </p>
            ) : (
              <div className="h-64 w-full" role="img" aria-label={t("executionsByDay")}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="day"
                      tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                      axisLine={{ stroke: "var(--border)" }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--card)",
                        borderColor: "var(--border)",
                        borderRadius: "var(--radius)",
                        color: "var(--card-foreground)",
                      }}
                      labelStyle={{ color: "var(--muted-foreground)" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="count"
                      name={t("metricExecutions")}
                      stroke="var(--primary)"
                      strokeWidth={2}
                      dot={{ fill: "var(--primary)", strokeWidth: 0, r: 3 }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("recentExecutions")}</CardTitle>
          </CardHeader>
          <CardContent>
            {latestExecutions.length === 0 ? (
              <p className="grid h-64 place-items-center text-sm text-muted-foreground">
                {t("noRecentExecutions")}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("executionTimestamp")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {latestExecutions.map(({ timestamp }, index) => (
                    <TableRow key={`${timestamp}-${index}`}>
                      <TableCell>{formatTimestamp(timestamp, locale)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
