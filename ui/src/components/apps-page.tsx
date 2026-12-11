"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode, RefObject } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fetchApiPayload } from "@/lib/api";
import {
  AppsFormatError,
  parseApps,
  parseAppAuthentications,
  type AppAuthentication,
  type IntegratedApp,
} from "@/lib/apps";
import { useLocale } from "@/lib/i18n";

type ListState<T> =
  | { status: "loading" }
  | { status: "ready"; items: T[] }
  | { status: "error"; kind: "load" | "format" };

type Tab = "apps" | "authentications";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function DialogFrame({
  dialogRef,
  title,
  description,
  children,
  onCancel,
}: {
  dialogRef: RefObject<HTMLDialogElement | null>;
  title: string;
  description?: string;
  children: ReactNode;
  onCancel: () => void;
}) {
  return (
    <dialog
      ref={dialogRef}
      onCancel={onCancel}
      className="w-[calc(100%-2rem)] max-w-lg rounded-xl border border-border bg-background p-0 text-foreground shadow-xl backdrop:bg-black/50"
    >
      <div className="space-y-4 p-6">
        <div>
          <h3 className="text-lg font-semibold">{title}</h3>
          {description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function AppsPage() {
  const router = useRouter();
  const { t } = useLocale();
  const [tab, setTab] = useState<Tab>("apps");
  const [search, setSearch] = useState("");
  const [appsState, setAppsState] = useState<ListState<IntegratedApp>>({ status: "loading" });
  const [appsAttempt, setAppsAttempt] = useState(0);
  const [authenticationsState, setAuthenticationsState] = useState<ListState<AppAuthentication>>({
    status: "loading",
  });
  const [authAttempt, setAuthAttempt] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedAppId, setSelectedAppId] = useState("");
  const [label, setLabel] = useState("");
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [pendingDelete, setPendingDelete] = useState<AppAuthentication | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "error" | "success"; message: string } | null>(
    null,
  );
  const createDialogRef = useRef<HTMLDialogElement>(null);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);

  const apps = appsState.status === "ready" ? appsState.items : [];
  const authApps = apps.filter((app) => app.authenticationParameters.length > 0);
  const selectedApp = authApps.find((app) => app.id === selectedAppId) ?? null;
  const filteredApps = apps.filter((app) => {
    const query = search.trim().toLocaleLowerCase();
    return (
      !query ||
      app.name.toLocaleLowerCase().includes(query) ||
      app.tags.some((tag) => tag.toLocaleLowerCase().includes(query))
    );
  });

  useEffect(() => {
    if (createOpen) {
      createDialogRef.current?.showModal();
    } else if (createDialogRef.current?.open) {
      createDialogRef.current.close();
    }
  }, [createOpen]);

  useEffect(() => {
    if (pendingDelete) {
      deleteDialogRef.current?.showModal();
    } else if (deleteDialogRef.current?.open) {
      deleteDialogRef.current.close();
    }
  }, [pendingDelete]);

  useEffect(() => {
    let active = true;
    async function loadApps() {
      try {
        const { response, payload } = await fetchApiPayload("/api/v1/apps", { method: "GET" });
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        if (!response.ok) {
          if (active) {
            setAppsState({ status: "error", kind: "load" });
          }
          return;
        }
        const parsed = parseApps(payload);
        if (active) {
          setAppsState({ status: "ready", items: parsed });
        }
      } catch (error) {
        if (active) {
          setAppsState({
            status: "error",
            kind: error instanceof AppsFormatError ? "format" : "load",
          });
        }
      }
    }
    void loadApps();
    return () => {
      active = false;
    };
  }, [appsAttempt, router]);

  useEffect(() => {
    let active = true;
    async function loadAuthentications() {
      setAuthenticationsState({ status: "loading" });
      try {
        const { response, payload } = await fetchApiPayload("/api/v1/apps/authentication", {
          method: "GET",
        });
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        if (!response.ok) {
          if (active) {
            setAuthenticationsState({ status: "error", kind: "load" });
          }
          return;
        }
        const parsed = parseAppAuthentications(payload);
        if (active) {
          setAuthenticationsState({ status: "ready", items: parsed });
        }
      } catch (error) {
        if (active) {
          setAuthenticationsState({
            status: "error",
            kind: error instanceof AppsFormatError ? "format" : "load",
          });
        }
      }
    }
    void loadAuthentications();
    return () => {
      active = false;
    };
  }, [authAttempt, router]);

  function openCreateDialog(appId = "") {
    setFeedback(null);
    setSelectedAppId(appId);
    setLabel("");
    setFieldValues({});
    setCreateOpen(true);
  }

  function closeCreateDialog() {
    setFieldValues({});
    setCreateOpen(false);
  }

  async function saveAuthentication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedApp || submitting) {
      return;
    }

    const fields = selectedApp.authenticationParameters.map((parameter) => ({
      key: parameter.name,
      value: Object.hasOwn(fieldValues, parameter.name)
        ? fieldValues[parameter.name]
        : "",
    }));
    setSubmitting(true);
    setFeedback(null);
    try {
      const { response, payload } = await fetchApiPayload("/api/v1/apps/authentication", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          app_id: selectedApp.id,
          app_name: selectedApp.name,
          label: label.trim(),
          fields,
          active: true,
        }),
      });
      const responseBody = isRecord(payload) ? payload : null;
      if (!response.ok || responseBody?.success === false) {
        setFeedback({ kind: "error", message: t("appsSaveError") });
        return;
      }
      setFeedback({ kind: "success", message: t("appsSaveSuccess") });
      setCreateOpen(false);
      setAuthAttempt((value) => value + 1);
    } catch {
      setFeedback({ kind: "error", message: t("appsSaveError") });
    } finally {
      setFieldValues({});
      setSubmitting(false);
    }
  }

  async function deleteAuthentication() {
    if (!pendingDelete || submitting) {
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const { response, payload } = await fetchApiPayload(
        `/api/v1/apps/authentication/${encodeURIComponent(pendingDelete.id)}`,
        { method: "DELETE" },
      );
      const responseBody = isRecord(payload) ? payload : null;
      if (!response.ok || responseBody?.success === false) {
        setFeedback({ kind: "error", message: t("appsDeleteError") });
        return;
      }
      setFeedback({ kind: "success", message: t("appsDeleteSuccess") });
      setPendingDelete(null);
      setAuthAttempt((value) => value + 1);
    } catch {
      setFeedback({ kind: "error", message: t("appsDeleteError") });
    } finally {
      setSubmitting(false);
    }
  }

  function renderListError<T>(state: ListState<T>, loadMessage: string, formatMessage: string) {
    if (state.status !== "error") {
      return null;
    }
    return (
      <div role="alert" className="rounded-xl border border-destructive/30 bg-card p-6">
        <p className="text-sm text-destructive">
          {state.kind === "format" ? formatMessage : loadMessage}
        </p>
        <button
          type="button"
          className="mt-3 text-sm font-medium text-primary underline-offset-4 hover:underline"
          onClick={() => {
            if (state === appsState) {
              setAppsState({ status: "loading" });
              setAppsAttempt((value) => value + 1);
            } else {
              setAuthenticationsState({ status: "loading" });
              setAuthAttempt((value) => value + 1);
            }
          }}
        >
          {t("retry")}
        </button>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{t("appsTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("appsDescription")}</p>
      </div>

      <div role="tablist" aria-label={t("appsSections")} className="flex gap-2 border-b border-border">
        {(["apps", "authentications"] as const).map((value) => (
          <button
            key={value}
            id={`apps-tab-${value}`}
            type="button"
            role="tab"
            aria-selected={tab === value}
            aria-controls={`apps-panel-${value}`}
            onClick={() => setTab(value)}
            className={`border-b-2 px-3 py-2 text-sm font-medium ${
              tab === value ? "border-primary text-foreground" : "border-transparent text-muted-foreground"
            }`}
          >
            {value === "apps" ? t("integratedApps") : t("integratedAuthentications")}
          </button>
        ))}
      </div>

      {feedback && !createOpen && !pendingDelete && (
        <p
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`rounded-lg border px-4 py-3 text-sm ${
            feedback.kind === "error"
              ? "border-destructive/30 text-destructive"
              : "border-primary/20 text-foreground"
          }`}
        >
          {feedback.message}
        </p>
      )}

      <section
        id="apps-panel-apps"
        role="tabpanel"
        aria-labelledby="apps-tab-apps"
        hidden={tab !== "apps"}
        className="space-y-4"
      >
        <label className="block max-w-md space-y-1 text-sm font-medium" htmlFor="apps-search">
          {t("appsSearch")}
          <input
            id="apps-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </label>
        {appsState.status === "loading" && (
          <p role="status" className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            {t("appsLoading")}
          </p>
        )}
        {renderListError(appsState, t("appsLoadError"), t("appsFormatError"))}
        {appsState.status === "ready" && (
          <Card>
            <CardHeader>
              <CardTitle>{t("integratedApps")}</CardTitle>
              <CardDescription>{filteredApps.length}</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("appsName")}</TableHead>
                    <TableHead>{t("appsVersion")}</TableHead>
                    <TableHead>{t("appsActionCount")}</TableHead>
                    <TableHead>{t("appsValidity")}</TableHead>
                    <TableHead>{t("actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredApps.length ? (
                    filteredApps.map((app) => (
                      <TableRow key={app.id}>
                        <TableCell className="max-w-[360px] whitespace-normal">
                          <p className="font-medium">{app.name}</p>
                          {app.description && (
                            <p className="mt-1 text-xs text-muted-foreground">{app.description}</p>
                          )}
                          {app.tags.length > 0 && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {t("appsTags")}: {app.tags.join(", ")}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>{app.appVersion || "—"}</TableCell>
                        <TableCell>{app.actionCount}</TableCell>
                        <TableCell>
                          {app.isValid === null
                            ? "—"
                            : app.isValid
                              ? t("appsValid")
                              : t("appsInvalid")}
                        </TableCell>
                        <TableCell>
                          {app.authenticationParameters.length > 0 && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setTab("authentications");
                                openCreateDialog(app.id);
                              }}
                            >
                              {t("appsConfigureAuthentication")}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                        {search ? t("appsNoMatches") : t("appsEmpty")}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </section>

      <section
        id="apps-panel-authentications"
        role="tabpanel"
        aria-labelledby="apps-tab-authentications"
        hidden={tab !== "authentications"}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">{t("integratedAuthentications")}</h3>
            <p className="text-sm text-muted-foreground">{t("appsAuthenticationDescription")}</p>
          </div>
          <Button type="button" onClick={() => openCreateDialog()}>
            {t("appsAddAuthentication")}
          </Button>
        </div>
        {authenticationsState.status === "loading" && (
          <p role="status" className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            {t("appsAuthenticationsLoading")}
          </p>
        )}
        {renderListError(
          authenticationsState,
          t("appsAuthenticationsLoadError"),
          t("appsFormatError"),
        )}
        {authenticationsState.status === "ready" && (
          <Card>
            <CardContent className="pt-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("appsName")}</TableHead>
                    <TableHead>{t("appsLabel")}</TableHead>
                    <TableHead>{t("appsFieldKeys")}</TableHead>
                    <TableHead>{t("appsAuthenticationStatus")}</TableHead>
                    <TableHead>{t("actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {authenticationsState.items.length ? (
                    authenticationsState.items.map((authentication) => (
                      <TableRow key={authentication.id}>
                        <TableCell>{authentication.appName || authentication.appId}</TableCell>
                        <TableCell>{authentication.label || "—"}</TableCell>
                        <TableCell className="max-w-[300px] whitespace-normal font-mono text-xs">
                          {authentication.fieldKeys.join(", ") || "—"}
                        </TableCell>
                        <TableCell>
                          {authentication.active ? t("appsActive") : t("appsInactive")}
                        </TableCell>
                        <TableCell>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              setFeedback(null);
                              setPendingDelete(authentication);
                            }}
                          >
                            {t("appsDelete")}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                        {t("appsAuthenticationsEmpty")}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </section>

      <DialogFrame
        dialogRef={createDialogRef}
        title={t("appsAddAuthentication")}
        description={t("appsAuthenticationSecretNote")}
        onCancel={closeCreateDialog}
      >
        {feedback?.kind === "error" && createOpen && (
          <p role="alert" className="text-sm text-destructive">
            {feedback.message}
          </p>
        )}
        <form className="space-y-4" onSubmit={(event) => void saveAuthentication(event)}>
          <label className="block space-y-1 text-sm font-medium" htmlFor="apps-auth-app">
            {t("appsChooseApp")}
            <select
              id="apps-auth-app"
              value={selectedAppId}
              required
              disabled={submitting}
              onChange={(event) => {
                setSelectedAppId(event.target.value);
                setFieldValues({});
              }}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="" disabled>
                {t("appsChooseAppPlaceholder")}
              </option>
              {authApps.map((app) => (
                <option key={app.id} value={app.id}>
                  {app.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1 text-sm font-medium" htmlFor="apps-auth-label">
            {t("appsLabel")}
            <input
              id="apps-auth-label"
              value={label}
              maxLength={120}
              required
              disabled={submitting}
              onChange={(event) => setLabel(event.target.value)}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </label>
          {selectedApp?.authenticationParameters.map((parameter, index) => (
            <label
              key={`${parameter.name}-${index}`}
              className="block space-y-1 text-sm font-medium"
              htmlFor={`apps-auth-field-${index}`}
            >
              {parameter.name}
              {parameter.required && <span aria-hidden="true"> *</span>}
              <input
                id={`apps-auth-field-${index}`}
                type="password"
                autoComplete="new-password"
                value={
                  Object.hasOwn(fieldValues, parameter.name)
                    ? fieldValues[parameter.name]
                    : ""
                }
                required={parameter.required}
                disabled={submitting}
                onChange={(event) =>
                  setFieldValues((current) => ({
                    ...current,
                    [parameter.name]: event.target.value,
                  }))
                }
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm font-normal outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              />
            </label>
          ))}
          {authApps.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("appsNoAuthParameters")}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={submitting} onClick={closeCreateDialog}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={submitting || !selectedApp}>
              {submitting ? t("appsSaving") : t("appsSaveAuthentication")}
            </Button>
          </div>
        </form>
      </DialogFrame>

      <DialogFrame
        dialogRef={deleteDialogRef}
        title={t("appsDeleteAuthenticationTitle")}
        description={t("appsDeleteAuthenticationConfirmation")}
        onCancel={() => setPendingDelete(null)}
      >
        {pendingDelete && (
          <div className="space-y-4">
            {feedback?.kind === "error" && (
              <p role="alert" className="text-sm text-destructive">
                {feedback.message}
              </p>
            )}
            <p className="text-sm">
              {pendingDelete.appName}: {pendingDelete.label}
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => setPendingDelete(null)}
              >
                {t("cancel")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={submitting}
                onClick={() => void deleteAuthentication()}
              >
                {submitting ? t("appsDeleting") : t("appsDelete")}
              </Button>
            </div>
          </div>
        )}
      </DialogFrame>
    </section>
  );
}
