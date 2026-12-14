"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Play, RefreshCw, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchApiPayload, getApiMessage } from "@/lib/api";
import { EXECUTION_ID_PATTERN } from "@/lib/executions";
import { useLocale } from "@/lib/i18n";
import { getLegacyEditorUrl, getWorkflowTimestamp } from "@/lib/workflows";

const GRAPH_KEYS = ["actions", "triggers", "branches"] as const;
type GraphKey = (typeof GRAPH_KEYS)[number];
type GraphArrays = Record<GraphKey, unknown[]>;
type RawWorkflow = Record<string, unknown> & { id: string; name: string };

type WorkflowSnapshot = {
  raw: RawWorkflow;
  id: string;
  name: string;
  description: string;
  tags: string[];
  status: string | null;
  updatedAt: string | number | undefined;
};

type PageState =
  | { status: "loading" }
  | { status: "ready"; workflow: WorkflowSnapshot }
  | { status: "not-found" }
  | { status: "error"; reason: "request" | "format" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getWorkflowObject(value: unknown, workflowId: string): RawWorkflow | null {
  if (!isRecord(value)) {
    return null;
  }
  const candidates = [value, value.workflow, value.data];
  return (
    candidates.find(
      (candidate): candidate is RawWorkflow =>
        isRecord(candidate) &&
        candidate.id === workflowId &&
        typeof candidate.name === "string",
    ) ?? null
  );
}

function parseWorkflow(value: unknown, workflowId: string): WorkflowSnapshot | null {
  const raw = getWorkflowObject(value, workflowId);
  if (!raw) {
    return null;
  }
  const updatedAt = [raw.updated_at, raw.edited_at, raw.updated, raw.time_edited].find(
    (candidate): candidate is string | number =>
      typeof candidate === "string" ||
      (typeof candidate === "number" && Number.isFinite(candidate)),
  );

  return {
    raw,
    id: workflowId,
    name: raw.name,
    description: typeof raw.description === "string" ? raw.description : "",
    tags: Array.isArray(raw.tags) && raw.tags.every((tag) => typeof tag === "string")
      ? raw.tags
      : [],
    status: typeof raw.status === "string" ? raw.status : null,
    updatedAt,
  };
}

function getGraphArrays(workflow: Record<string, unknown>): GraphArrays | null {
  const { actions, triggers, branches } = workflow;
  if (!Array.isArray(actions) || !Array.isArray(triggers) || !Array.isArray(branches)) {
    return null;
  }
  return { actions, triggers, branches };
}

function deeplyEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) {
    return true;
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((value, index) => deeplyEqual(value, right[index]))
    );
  }
  if (!isRecord(left) || !isRecord(right)) {
    return false;
  }
  const leftKeys = Object.keys(left).sort();
  const rightKeys = Object.keys(right).sort();
  return (
    leftKeys.length === rightKeys.length &&
    leftKeys.every(
      (key, index) => key === rightKeys[index] && deeplyEqual(left[key], right[key]),
    )
  );
}

function sameGraph(left: GraphArrays, right: GraphArrays): boolean {
  return GRAPH_KEYS.every((key) => deeplyEqual(left[key], right[key]));
}

function graphCounts(graph: GraphArrays): Record<GraphKey, number> {
  return {
    actions: graph.actions.length,
    triggers: graph.triggers.length,
    branches: graph.branches.length,
  };
}

function WorkflowDialog({
  open,
  onOpenChange,
  labelledBy,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  labelledBy: string;
  children: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/50"
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange(false);
      }}
      onClose={() => onOpenChange(false)}
    >
      {children}
    </dialog>
  );
}

export function WorkflowOverviewPage({ workflowId }: { workflowId: string }) {
  const router = useRouter();
  const { locale, t } = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState<PageState>({ status: "loading" });
  const [workflowName, setWorkflowName] = useState("");
  const [description, setDescription] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [runDialogOpen, setRunDialogOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const workflowIdValid = EXECUTION_ID_PATTERN.test(workflowId);

  useEffect(() => {
    let active = true;

    async function loadWorkflow() {
      if (!workflowIdValid) {
        setPage({ status: "error", reason: "format" });
        return;
      }
      try {
        const { response, payload } = await fetchApiPayload(
          `/api/v1/workflows/${encodeURIComponent(workflowId)}`,
        );
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        if (response.status === 404) {
          if (active) {
            setPage({ status: "not-found" });
          }
          return;
        }
        if (!response.ok || (isRecord(payload) && payload.success === false)) {
          if (active) {
            setPage({ status: "error", reason: "request" });
          }
          return;
        }
        const workflow = parseWorkflow(payload, workflowId);
        if (!workflow) {
          if (active) {
            setPage({ status: "error", reason: "format" });
          }
          return;
        }
        if (active) {
          setPage({ status: "ready", workflow });
          setWorkflowName(workflow.name);
          setDescription(workflow.description);
          setTagsText(workflow.tags.join("\n"));
          setSaveError(null);
          setSaveNotice(null);
        }
      } catch {
        if (active) {
          setPage({ status: "error", reason: "request" });
        }
      }
    }

    void loadWorkflow();
    return () => {
      active = false;
    };
  }, [attempt, router, workflowId, workflowIdValid]);

  function refresh() {
    setPage({ status: "loading" });
    setSaveError(null);
    setSaveNotice(null);
    setValidationError(null);
    setAttempt((value) => value + 1);
  }

  async function saveMetadata(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (page.status !== "ready" || page.workflow.id !== workflowId || saving) {
      return;
    }

    const name = workflowName.trim();
    if (!name) {
      setValidationError(t("workflowNameRequired"));
      return;
    }
    if (Array.from(name).length > 120) {
      setValidationError(t("workflowNameTooLong"));
      return;
    }

    const tags = tagsText === "" ? [] : tagsText.split(/\r?\n/).map((tag) => tag.trim());
    if (tags.some((tag) => !tag)) {
      setValidationError(t("workflowTagEmpty"));
      return;
    }
    const normalizedTags = tags.map((tag) => tag.toLocaleLowerCase(locale));
    if (new Set(normalizedTags).size !== normalizedTags.length) {
      setValidationError(t("workflowTagDuplicate"));
      return;
    }

    const displayedGraph = getGraphArrays(page.workflow.raw);
    if (!displayedGraph) {
      setSaveError(t("workflowSaveUnsafe"));
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSaveNotice(null);
    setValidationError(null);
    try {
      let latestRequest: Awaited<ReturnType<typeof fetchApiPayload>>;
      try {
        latestRequest = await fetchApiPayload(
          `/api/v1/workflows/${encodeURIComponent(workflowId)}`,
        );
      } catch {
        setSaveError(t("workflowPreSaveCheckFailed"));
        return;
      }
      const { response: latestResponse, payload: latestPayload } = latestRequest;
      if (latestResponse.status === 401) {
        router.replace("/login");
        return;
      }
      if (
        !latestResponse.ok ||
        (isRecord(latestPayload) && latestPayload.success === false)
      ) {
        setSaveError(
          getApiMessage(isRecord(latestPayload) ? latestPayload : null) ??
            t("workflowPreSaveCheckFailed"),
        );
        return;
      }

      const latestWorkflow = parseWorkflow(latestPayload, workflowId);
      const latestGraph = latestWorkflow ? getGraphArrays(latestWorkflow.raw) : null;
      if (!latestWorkflow || !latestGraph) {
        setSaveError(t("workflowSaveUnsafe"));
        return;
      }
      if (!sameGraph(displayedGraph, latestGraph)) {
        setSaveError(t("workflowSaveConflict"));
        return;
      }

      const beforeSaveCounts = graphCounts(latestGraph);
      const updatedWorkflow = {
        ...latestWorkflow.raw,
        name,
        description,
        tags,
      };
      let saveRequest: Awaited<ReturnType<typeof fetchApiPayload>>;
      try {
        saveRequest = await fetchApiPayload(
          `/api/v1/workflows/${encodeURIComponent(workflowId)}`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify(updatedWorkflow),
          },
        );
      } catch {
        setSaveError(t("requestFailed"));
        return;
      }
      const { response: saveResponse, payload: savePayload } = saveRequest;
      if (saveResponse.status === 401) {
        router.replace("/login");
        return;
      }
      if (!saveResponse.ok || (isRecord(savePayload) && savePayload.success === false)) {
        setSaveError(
          getApiMessage(isRecord(savePayload) ? savePayload : null) ??
            t("workflowSaveFailed"),
        );
        return;
      }

      let verifyRequest: Awaited<ReturnType<typeof fetchApiPayload>>;
      try {
        verifyRequest = await fetchApiPayload(
          `/api/v1/workflows/${encodeURIComponent(workflowId)}`,
        );
      } catch {
        setSaveError(t("workflowSaveVerificationFailed"));
        return;
      }
      const { response: verifyResponse, payload: verifyPayload } = verifyRequest;
      if (
        verifyResponse.status === 401 ||
        !verifyResponse.ok ||
        (isRecord(verifyPayload) && verifyPayload.success === false)
      ) {
        if (verifyResponse.status === 401) {
          router.replace("/login");
          return;
        }
        setSaveError(t("workflowSaveVerificationFailed"));
        return;
      }

      const verifiedWorkflow = parseWorkflow(verifyPayload, workflowId);
      const verifiedGraph = verifiedWorkflow ? getGraphArrays(verifiedWorkflow.raw) : null;
      if (!verifiedWorkflow || !verifiedGraph) {
        setSaveError(t("workflowSaveVerificationFailed"));
        return;
      }

      setPage({ status: "ready", workflow: verifiedWorkflow });
      setWorkflowName(verifiedWorkflow.name);
      setDescription(verifiedWorkflow.description);
      setTagsText(verifiedWorkflow.tags.join("\n"));
      const afterSaveCounts = graphCounts(verifiedGraph);
      const countsMatch = GRAPH_KEYS.every(
        (key) => beforeSaveCounts[key] === afterSaveCounts[key],
      );
      if (countsMatch) {
        setSaveNotice(t("workflowSaved"));
      } else {
        setSaveError(
          `${t("workflowGraphCountMismatch")} ${t("actions")}: ${beforeSaveCounts.actions} → ${afterSaveCounts.actions}; ${t("triggersTitle")}: ${beforeSaveCounts.triggers} → ${afterSaveCounts.triggers}; ${t("workflowBranches")}: ${beforeSaveCounts.branches} → ${afterSaveCounts.branches}.`,
        );
      }
    } catch {
      setSaveError(t("requestFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function runWorkflow(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (page.status !== "ready" || page.workflow.id !== workflowId || running) {
      return;
    }
    setRunning(true);
    setRunError(null);
    try {
      const { response, payload } = await fetchApiPayload(
        `/api/v1/workflows/${encodeURIComponent(workflowId)}/run`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            execution_argument: "",
            execution_source: "form",
          }),
        },
      );
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok || (isRecord(payload) && payload.success === false)) {
        setRunError(
          getApiMessage(isRecord(payload) ? payload : null) ?? t("workflowRunError"),
        );
        return;
      }
      const executionId =
        isRecord(payload) && typeof payload.execution_id === "string"
          ? payload.execution_id
          : null;
      if (!executionId || !EXECUTION_ID_PATTERN.test(executionId)) {
        setRunError(t("workflowRunError"));
        return;
      }
      setRunDialogOpen(false);
      router.push(
        `/workflows/${encodeURIComponent(workflowId)}/executions/${encodeURIComponent(executionId)}`,
      );
    } catch {
      setRunError(t("requestFailed"));
    } finally {
      setRunning(false);
    }
  }

  if (
    page.status === "loading" ||
    (page.status === "ready" && page.workflow.id !== workflowId)
  ) {
    return (
      <Card aria-busy="true">
        <span className="sr-only">{t("workflowDetailLoading")}</span>
        <CardHeader>
          <Skeleton className="h-5 w-56" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (page.status === "not-found") {
    return (
      <section role="status" className="rounded-xl border border-border p-6">
        <p className="text-sm">{t("workflowNotFound")}</p>
        <Link href="/workflows" className="mt-4 inline-flex text-sm text-primary hover:underline">
          <ArrowLeft aria-hidden="true" className="mr-1 size-4" />
          {t("workflowsTitle")}
        </Link>
      </section>
    );
  }

  if (page.status === "error") {
    return (
      <section role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-6">
        <p className="text-sm font-medium text-destructive">
          {page.reason === "format" ? t("workflowDetailFormatError") : t("workflowDetailLoadError")}
        </p>
        <Button type="button" variant="outline" className="mt-4" onClick={refresh}>
          <RefreshCw aria-hidden="true" />
          {t("retry")}
        </Button>
      </section>
    );
  }

  const workflow = page.workflow;
  const graph = getGraphArrays(workflow.raw);
  const updatedAt = getWorkflowTimestamp(workflow.updatedAt);
  const editorUrl = getLegacyEditorUrl(workflowId);
  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link
            href="/workflows"
            className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            {t("workflowsTitle")}
          </Link>
          <h1 className="truncate text-xl font-semibold">{workflow.name}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {editorUrl && (
            <a
              href={editorUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-sm font-medium transition-colors hover:bg-muted"
            >
              {t("openWorkflowEditor")}
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          )}
          <Link
            href={`/workflows/${encodeURIComponent(workflowId)}/executions`}
            className="inline-flex h-8 items-center rounded-lg border border-border px-2.5 text-sm font-medium transition-colors hover:bg-muted"
          >
            {t("executionHistory")}
          </Link>
          <Button
            type="button"
            onClick={() => {
              setRunError(null);
              setRunDialogOpen(true);
            }}
          >
            <Play aria-hidden="true" />
            {t("runWorkflow")}
          </Button>
          <Button type="button" variant="outline" onClick={refresh} disabled={saving}>
            <RefreshCw aria-hidden="true" />
            {t("retry")}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("workflowOverviewTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">{t("workflowStatus")}</dt>
              <dd className="mt-1 break-words">{workflow.status ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("lastUpdated")}</dt>
              <dd className="mt-1">
                {updatedAt === null ? "—" : dateFormatter.format(new Date(updatedAt))}
              </dd>
            </div>
            {graph && GRAPH_KEYS.map((key) => (
              <div key={key}>
                <dt className="text-xs text-muted-foreground">
                  {key === "actions"
                    ? t("actions")
                    : key === "triggers"
                      ? t("triggersTitle")
                      : t("workflowBranches")}
                </dt>
                <dd className="mt-1">{graph[key].length}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("workflowMetadataTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={(event) => void saveMetadata(event)}>
            <div className="space-y-2">
              <label htmlFor="workflow-overview-name" className="text-sm font-medium">
                {t("workflowName")}
              </label>
              <Input
                id="workflow-overview-name"
                required
                maxLength={120}
                value={workflowName}
                disabled={!graph || saving}
                onChange={(event) => {
                  setWorkflowName(event.target.value);
                  setValidationError(null);
                  setSaveNotice(null);
                }}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="workflow-overview-description" className="text-sm font-medium">
                {t("workflowDescriptionLabel")}
              </label>
              <textarea
                id="workflow-overview-description"
                className="min-h-24 w-full rounded-lg border border-input bg-background p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                value={description}
                disabled={!graph || saving}
                onChange={(event) => {
                  setDescription(event.target.value);
                  setSaveNotice(null);
                }}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="workflow-overview-tags" className="text-sm font-medium">
                {t("workflowTags")}
              </label>
              <textarea
                id="workflow-overview-tags"
                className="min-h-24 w-full rounded-lg border border-input bg-background p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                value={tagsText}
                disabled={!graph || saving}
                onChange={(event) => {
                  setTagsText(event.target.value);
                  setValidationError(null);
                  setSaveNotice(null);
                }}
                aria-describedby="workflow-tags-help"
              />
              <p id="workflow-tags-help" className="text-xs text-muted-foreground">
                {t("workflowTagsHelp")}
              </p>
            </div>
            {!graph && (
              <p role="alert" className="text-sm text-destructive">
                {t("workflowSaveUnsafe")}
              </p>
            )}
            {validationError && (
              <p role="alert" className="text-sm text-destructive">{validationError}</p>
            )}
            {saveError && <p role="alert" className="text-sm text-destructive">{saveError}</p>}
            {saveNotice && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{saveNotice}</p>}
            <div className="flex justify-end">
              <Button type="submit" disabled={!graph || saving}>
                <Save aria-hidden="true" />
                {saving ? t("workflowSaving") : t("workflowSaveMetadata")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <WorkflowDialog
        open={runDialogOpen}
        labelledBy="run-workflow-title"
        onOpenChange={(open) => {
          if (!running) {
            setRunDialogOpen(open);
          }
        }}
      >
        <form onSubmit={(event) => void runWorkflow(event)}>
          <div className="space-y-2 border-b border-border p-6">
            <h2 id="run-workflow-title" className="text-lg font-semibold">
              {t("runWorkflowTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">{t("runWorkflowConfirmation")}</p>
            <p className="break-all font-medium">{workflow.name}</p>
          </div>
          <div className="space-y-3 p-6">
            {runError && <p role="alert" className="text-sm text-destructive">{runError}</p>}
          </div>
          <div className="flex justify-end gap-2 border-t border-border p-4">
            <Button
              type="button"
              variant="outline"
              autoFocus
              disabled={running}
              onClick={() => setRunDialogOpen(false)}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={running}>
              <Play aria-hidden="true" />
              {running ? t("startingWorkflow") : t("runWorkflow")}
            </Button>
          </div>
        </form>
      </WorkflowDialog>
    </div>
  );
}
