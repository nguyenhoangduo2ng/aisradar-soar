"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Plus, RefreshCw, Search, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fetchApiPayload, getApiMessage } from "@/lib/api";
import { useLocale } from "@/lib/i18n";
import { EXECUTION_ID_PATTERN } from "@/lib/executions";
import {
  getLegacyEditorUrl,
  getWorkflowTimestamp,
  parseWorkflowTags,
  parseWorkflows,
  WORKFLOW_ID_PATTERN,
  WorkflowsFormatError,
  type WorkflowRecord,
} from "@/lib/workflows";

type RequestState =
  | { status: "loading" }
  | { status: "ready"; workflows: WorkflowRecord[]; droppedEntries: number }
  | { status: "error"; reason: "request" | "format" };

const EMPTY_WORKFLOWS: WorkflowRecord[] = [];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function displayText(value: string, limit = 120) {
  return value.length > limit ? `${value.slice(0, limit)}…` : value;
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

function WorkflowsSkeleton({ label }: { label: string }) {
  return (
    <Card aria-label={label} aria-busy="true">
      <CardHeader>
        <Skeleton className="h-5 w-48" />
      </CardHeader>
      <CardContent className="space-y-4">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="flex items-center gap-4">
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-28" />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function WorkflowsPanel() {
  const router = useRouter();
  const { locale, t } = useLocale();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<RequestState>({ status: "loading" });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "updated">("name");
  const [createOpen, setCreateOpen] = useState(false);
  const [workflowName, setWorkflowName] = useState("");
  const [workflowDescription, setWorkflowDescription] = useState("");
  const [workflowTagsText, setWorkflowTagsText] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const createRequestRef = useRef(false);
  const [deleteTarget, setDeleteTarget] = useState<WorkflowRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadWorkflows() {
      try {
        const { response, payload } = await fetchApiPayload("/api/v1/workflows");
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        if (!response.ok) {
          if (active) {
            setState({ status: "error", reason: "request" });
          }
          return;
        }

        try {
          const parsed = parseWorkflows(payload);
          if (active) {
            setState({
              status: "ready",
              workflows: parsed.workflows,
              droppedEntries: parsed.droppedEntries,
            });
          }
        } catch (error) {
          if (active) {
            setState({
              status: "error",
              reason: error instanceof WorkflowsFormatError ? "format" : "request",
            });
          }
        }
      } catch {
        if (active) {
          setState({ status: "error", reason: "request" });
        }
      }
    }

    void loadWorkflows();
    return () => {
      active = false;
    };
  }, [attempt, router]);

  const workflows = state.status === "ready" ? state.workflows : EMPTY_WORKFLOWS;
  const statusOptions = useMemo(
    () => [...new Set(workflows.flatMap((workflow) => (workflow.status ? [workflow.status] : [])))],
    [workflows],
  );
  const tagOptions = useMemo(
    () => [...new Set(workflows.flatMap((workflow) => workflow.tags ?? []))].slice(0, 100),
    [workflows],
  );
  const hasUpdatedAt = workflows.some(
    (workflow) => getWorkflowTimestamp(workflow.updatedAt) !== null,
  );
  const filteredWorkflows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase(locale);
    return workflows
      .filter((workflow) => {
        const matchesSearch = workflow.name.toLocaleLowerCase(locale).includes(query);
        const matchesStatus = !statusFilter || workflow.status === statusFilter;
        const matchesTag = !tagFilter || workflow.tags?.includes(tagFilter) === true;
        return matchesSearch && matchesStatus && matchesTag;
      })
      .sort((left, right) => {
        if (sortBy === "updated" && hasUpdatedAt) {
          const leftDate = getWorkflowTimestamp(left.updatedAt) ?? 0;
          const rightDate = getWorkflowTimestamp(right.updatedAt) ?? 0;
          return rightDate - leftDate || left.name.localeCompare(right.name, locale);
        }
        return left.name.localeCompare(right.name, locale);
      });
  }, [hasUpdatedAt, locale, search, sortBy, statusFilter, tagFilter, workflows]);

  function refresh() {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  }

  function resetCreateForm() {
    setWorkflowName("");
    setWorkflowDescription("");
    setWorkflowTagsText("");
    setCreateError(null);
  }

  function setCreateDialogOpen(open: boolean) {
    if (open) {
      resetCreateForm();
      setCreateOpen(true);
    } else if (!createRequestRef.current) {
      resetCreateForm();
      setCreateOpen(false);
    }
  }

  async function createWorkflow(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = workflowName.trim();
    if (createRequestRef.current) {
      return;
    }
    if (!name) {
      setCreateError(t("workflowNameRequired"));
      return;
    }
    if (Array.from(name).length > 120) {
      setCreateError(t("workflowNameTooLong"));
      return;
    }
    if (Array.from(workflowDescription).length > 500) {
      setCreateError(t("workflowDescriptionTooLong"));
      return;
    }

    const parsedTags = parseWorkflowTags(workflowTagsText, locale);
    if (parsedTags.error) {
      setCreateError(
        parsedTags.error === "empty" ? t("workflowTagEmpty") : t("workflowTagDuplicate"),
      );
      return;
    }

    createRequestRef.current = true;
    setCreating(true);
    setCreateError(null);
    try {
      const { response, payload } = await fetchApiPayload("/api/v1/workflows", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          name,
          description: workflowDescription,
          tags: parsedTags.tags,
          blogpost: "",
          status: "test",
          default_return_value: "",
          usecase_ids: [],
        }),
      });
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok || (isRecord(payload) && payload.success === false)) {
        setCreateError(getApiMessage(isRecord(payload) ? payload : null) ?? t("workflowCreateFailed"));
        return;
      }
      const id =
        isRecord(payload) && typeof payload.id === "string" && WORKFLOW_ID_PATTERN.test(payload.id)
          ? payload.id
          : null;
      if (!id) {
        setCreateError(t("workflowCreateMissingId"));
        refresh();
        return;
      }

      createRequestRef.current = false;
      resetCreateForm();
      setCreateOpen(false);
      router.push(`/workflows/${id}`);
    } catch {
      setCreateError(t("requestFailed"));
    } finally {
      createRequestRef.current = false;
      setCreating(false);
    }
  }

  async function deleteWorkflow() {
    if (!deleteTarget || !/^[A-Za-z0-9_-]{8,64}$/.test(deleteTarget.id) || deleting) {
      return;
    }

    setDeleting(true);
    setDeleteError(null);
    try {
      const { response, payload } = await fetchApiPayload(
        `/api/v1/workflows/${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE", headers: { Accept: "application/json" } },
      );
      if (response.status === 401) {
        router.replace("/login");
        return;
      }
      if (!response.ok || (isRecord(payload) && payload.success === false)) {
        setDeleteError(getApiMessage(isRecord(payload) ? payload : null) ?? t("workflowDeleteFailed"));
        return;
      }
      setDeleteTarget(null);
      refresh();
    } catch {
      setDeleteError(t("requestFailed"));
    } finally {
      setDeleting(false);
    }
  }

  if (state.status === "loading" && !createOpen) {
    return <WorkflowsSkeleton label={t("workflowListLoading")} />;
  }

  if (state.status === "error" && !createOpen) {
    return (
      <section role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-6">
        <p className="text-sm font-medium text-destructive">
          {state.reason === "format" ? t("workflowFormatError") : t("workflowLoadError")}
        </p>
        <Button type="button" variant="outline" className="mt-4" onClick={refresh}>
          <RefreshCw aria-hidden="true" />
          {t("retry")}
        </Button>
      </section>
    );
  }

  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>{t("workflowsTitle")}</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">{t("workflowsDescription")}</p>
          </div>
          <Button
            type="button"
            onClick={() => {
              setCreateDialogOpen(true);
            }}
          >
            <Plus aria-hidden="true" />
            {t("createWorkflow")}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {state.status === "ready" && state.droppedEntries > 0 && (
            <p className="text-sm text-muted-foreground">
              {t("droppedWorkflowEntries")}: {state.droppedEntries}
            </p>
          )}
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <label className="relative">
              <span className="sr-only">{t("searchWorkflows")}</span>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                className="pl-9"
                type="search"
                value={search}
                placeholder={t("searchWorkflows")}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            {statusOptions.length > 0 && (
              <label className="flex h-8 items-center gap-2 rounded-lg border border-input px-2.5 text-sm">
                <span className="shrink-0 text-muted-foreground">{t("workflowStatus")}</span>
                <select
                  aria-label={t("workflowStatus")}
                  className="min-w-0 flex-1 bg-transparent outline-none"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                >
                  <option value="">{t("allStatuses")}</option>
                  {statusOptions.map((status) => (
                    <option key={status} value={status}>
                      {displayText(status, 80)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {tagOptions.length > 0 && (
              <label className="flex h-8 items-center gap-2 rounded-lg border border-input px-2.5 text-sm">
                <span className="shrink-0 text-muted-foreground">{t("workflowTag")}</span>
                <select
                  aria-label={t("workflowTag")}
                  className="min-w-0 flex-1 bg-transparent outline-none"
                  value={tagFilter}
                  onChange={(event) => setTagFilter(event.target.value)}
                >
                  <option value="">{t("allTags")}</option>
                  {tagOptions.map((tag, index) => (
                    <option key={`${tag}-${index}`} value={tag}>
                      {displayText(tag, 80)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex h-8 items-center gap-2 rounded-lg border border-input px-2.5 text-sm">
              <span className="shrink-0 text-muted-foreground">{t("sortWorkflows")}</span>
              <select
                aria-label={t("sortWorkflows")}
                className="min-w-0 flex-1 bg-transparent outline-none"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value === "updated" ? "updated" : "name")}
              >
                <option value="name">{t("sortByName")}</option>
                {hasUpdatedAt && <option value="updated">{t("sortByUpdated")}</option>}
              </select>
            </label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-4">
          {workflows.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">{t("noWorkflows")}</p>
          ) : filteredWorkflows.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">{t("noWorkflowMatches")}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("workflowName")}</TableHead>
                  {statusOptions.length > 0 && <TableHead>{t("workflowStatus")}</TableHead>}
                  {tagOptions.length > 0 && <TableHead>{t("workflowTags")}</TableHead>}
                  {hasUpdatedAt && <TableHead>{t("lastUpdated")}</TableHead>}
                  <TableHead className="text-right">{t("actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredWorkflows.map((workflow, index) => {
                  const editorUrl = getLegacyEditorUrl(workflow.id);
                  const timestamp = getWorkflowTimestamp(workflow.updatedAt);
                  return (
                    <TableRow key={`${workflow.id}-${index}`}>
                      <TableCell className="max-w-[360px] font-medium">
                        {EXECUTION_ID_PATTERN.test(workflow.id) ? (
                          <Link
                            href={`/workflows/${encodeURIComponent(workflow.id)}`}
                            className="block truncate text-primary hover:underline"
                          >
                            {displayText(workflow.name)}
                          </Link>
                        ) : (
                          <span className="block truncate">{displayText(workflow.name)}</span>
                        )}
                      </TableCell>
                      {statusOptions.length > 0 && (
                        <TableCell className="max-w-[180px]">
                          {workflow.status ? (
                            <span className="inline-flex max-w-full truncate rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                              {displayText(workflow.status, 80)}
                            </span>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                      )}
                      {tagOptions.length > 0 && (
                        <TableCell className="max-w-[240px]">
                          <div className="flex flex-wrap gap-1">
                            {(workflow.tags ?? []).slice(0, 5).map((tag, tagIndex) => (
                              <span
                                key={`${tag}-${tagIndex}`}
                                className="max-w-full truncate rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground"
                              >
                                {displayText(tag, 60)}
                              </span>
                            ))}
                            {(workflow.tags?.length ?? 0) > 5 && (
                            <span className="text-xs text-muted-foreground">
                              +{(workflow.tags?.length ?? 0) - 5}
                            </span>
                            )}
                          </div>
                        </TableCell>
                      )}
                      {hasUpdatedAt && (
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {timestamp === null ? "—" : dateFormat.format(new Date(timestamp))}
                        </TableCell>
                      )}
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          {editorUrl && (
                            <a
                              href={editorUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-sm font-medium transition-colors hover:bg-muted"
                            >
                              {t("openEditor")}
                              <ArrowUpRight aria-hidden="true" className="size-4" />
                            </a>
                          )}
                          {EXECUTION_ID_PATTERN.test(workflow.id) && (
                            <>
                              <Link
                                href={`/workflows/${encodeURIComponent(workflow.id)}/executions`}
                                className="inline-flex h-8 items-center rounded-lg border border-border px-2.5 text-sm font-medium transition-colors hover:bg-muted"
                              >
                                {t("executionHistory")}
                              </Link>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`${t("deleteWorkflow")}: ${displayText(workflow.name, 80)}`}
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget(workflow);
                                }}
                              >
                                <Trash2 aria-hidden="true" className="text-destructive" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <WorkflowDialog
        open={createOpen}
        onOpenChange={setCreateDialogOpen}
        labelledBy="create-workflow-title"
      >
        <form onSubmit={(event) => void createWorkflow(event)}>
          <div className="space-y-2 border-b border-border p-6">
            <h2 id="create-workflow-title" className="text-lg font-semibold">
              {t("createWorkflowTitle")}
            </h2>
            <p className="text-sm text-muted-foreground">{t("createWorkflowDescription")}</p>
          </div>
          <div className="space-y-4 p-6">
            <div className="space-y-2">
              <label htmlFor="workflow-name" className="text-sm font-medium">
                {t("workflowName")}
              </label>
              <Input
                id="workflow-name"
                autoFocus
                maxLength={120}
                required
                disabled={creating}
                value={workflowName}
                placeholder={t("workflowNamePlaceholder")}
                onChange={(event) => {
                  setWorkflowName(event.target.value);
                  setCreateError(null);
                }}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="workflow-description" className="text-sm font-medium">
                {t("workflowDescriptionLabel")}
              </label>
              <textarea
                id="workflow-description"
                className="min-h-20 w-full rounded-lg border border-input bg-background p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                maxLength={500}
                value={workflowDescription}
                disabled={creating}
                onChange={(event) => {
                  setWorkflowDescription(event.target.value);
                  setCreateError(null);
                }}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="workflow-tags" className="text-sm font-medium">
                {t("workflowTags")}
              </label>
              <textarea
                id="workflow-tags"
                className="min-h-20 w-full rounded-lg border border-input bg-background p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                value={workflowTagsText}
                disabled={creating}
                onChange={(event) => {
                  setWorkflowTagsText(event.target.value);
                  setCreateError(null);
                }}
                aria-describedby="workflow-create-tags-help"
              />
              <p id="workflow-create-tags-help" className="text-xs text-muted-foreground">
                {t("workflowTagsHelp")}
              </p>
            </div>
            {createError && <p role="alert" className="text-sm text-destructive">{createError}</p>}
          </div>
          <div className="flex justify-end gap-2 border-t border-border p-4">
            <Button
              type="button"
              variant="outline"
              disabled={creating}
              onClick={() => setCreateDialogOpen(false)}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? t("creatingWorkflow") : t("createWorkflow")}
            </Button>
          </div>
        </form>
      </WorkflowDialog>

      <WorkflowDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        labelledBy="delete-workflow-title"
      >
        <div className="space-y-2 border-b border-border p-6">
          <h2 id="delete-workflow-title" className="text-lg font-semibold">
            {t("deleteWorkflowTitle")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("deleteWorkflowConfirmation")}{" "}
            <strong className="break-all text-foreground">
              {deleteTarget ? displayText(deleteTarget.name) : ""}
            </strong>
          </p>
        </div>
        <div className="space-y-3 p-6">
          {deleteError && <p role="alert" className="text-sm text-destructive">{deleteError}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-border p-4">
          <Button
            type="button"
            variant="outline"
            autoFocus
            disabled={deleting}
            onClick={() => setDeleteTarget(null)}
          >
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={deleting}
            onClick={() => void deleteWorkflow()}
          >
            {deleting ? t("deletingWorkflow") : t("deleteWorkflow")}
          </Button>
        </div>
      </WorkflowDialog>
    </div>
  );
}
