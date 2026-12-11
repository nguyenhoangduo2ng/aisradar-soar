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
import {
  DashboardFormatError,
  dashboardEndpoints,
  parseExecutionEntries,
  parseStatsTotal,
} from "@/lib/dashboard-api";
import { fetchApiPayload } from "@/lib/api";

type DashboardData = {
  executionsTotal: number | null;
  successfulExecutions: number | null;
  workflowCount: number;
  appCount: number;
  executions: { date: number; value: number }[];
  droppedEntries: number;
};
type RequestState =
  | { status: "loading" }
  | { status: "ready"; data: DashboardData }
  | { status: "error"; reason: "request" | "format" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseCollection(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value) || !value.every(isRecord)) {
    throw new DashboardFormatError();
  }
  return value;
}

function formatExecutionDate(date: number, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(date));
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
          const parsedExecutions = parseExecutionEntries(executions.payload);
          setState({
            status: "ready",
            data: {
              executionsTotal: parseStatsTotal(executions.payload),
              successfulExecutions: parseStatsTotal(successfulExecutions.payload),
              workflowCount: parseCollection(workflows.payload).length,
              appCount: parseCollection(apps.payload).length,
              executions: parsedExecutions.entries,
              droppedEntries: parsedExecutions.droppedEntries,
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

  const sortedExecutions = useMemo(
    () =>
      state.status === "ready"
        ? [...state.data.executions].sort((left, right) => left.date - right.date)
        : [],
    [state],
  );
  const chartData = useMemo(
    () =>
      sortedExecutions.slice(-30).map(({ date, value }) => ({
        day: new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" }).format(
          new Date(date),
        ),
        count: value,
      })),
    [locale, sortedExecutions],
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

  const latestExecutions = sortedExecutions.slice(-7);
  const numberFormat = new Intl.NumberFormat(locale);
  const allExecutionsAreZero =
    state.data.executions.length > 0 && state.data.executions.every(({ value }) => value === 0);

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
              <>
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
                {allExecutionsAreZero && (
                  <p className="mt-2 text-sm text-muted-foreground">{t("zeroExecutionValues")}</p>
                )}
              </>
            )}
            <p className="mt-2 text-sm text-muted-foreground">
              {t("droppedExecutionEntries")}: {state.data.droppedEntries}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("recentExecutionDays")}</CardTitle>
          </CardHeader>
          <CardContent>
            {latestExecutions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t("noExecutionEntries")}
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("executionDate")}</TableHead>
                    <TableHead className="text-right">{t("executionCount")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {latestExecutions.map(({ date, value }, index) => (
                    <TableRow key={`${date}-${index}`}>
                      <TableCell>{formatExecutionDate(date, locale)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {numberFormat.format(value)}
                      </TableCell>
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
