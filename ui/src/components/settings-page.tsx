"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fetchApi, fetchApiPayload, requiresLogin } from "@/lib/api";
import { useLocale } from "@/lib/i18n";
import {
  parseOrganizationMembers,
  parseSettingsProfile,
  SettingsFormatError,
  type SettingsMember,
  type SettingsProfile,
} from "@/lib/settings";

type SettingsState =
  | { status: "loading" }
  | { status: "ready"; profile: SettingsProfile; members: SettingsMember[] }
  | { status: "error"; kind: "load" | "format" };

class SettingsUnauthorizedError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function SettingsPage() {
  const router = useRouter();
  const { t } = useLocale();
  const [state, setState] = useState<SettingsState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [selectedOrgId, setSelectedOrgId] = useState("");
  const [confirmingOrgChange, setConfirmingOrgChange] = useState(false);
  const [changingOrg, setChangingOrg] = useState(false);
  const [changeError, setChangeError] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    let active = true;

    async function loadSettings() {
      try {
        const { response, body } = await fetchApi("/api/v1/getinfo");
        if (requiresLogin(response, body)) {
          throw new SettingsUnauthorizedError();
        }
        const profile = parseSettingsProfile(body);
        let members: SettingsMember[] = [];

        if (profile.activeOrg) {
          const organizationResponse = await fetchApiPayload(
            `/api/v1/orgs/${encodeURIComponent(profile.activeOrg.id)}`,
            { method: "GET" },
          );
          if (organizationResponse.response.status === 401) {
            throw new SettingsUnauthorizedError();
          }
          if (!organizationResponse.response.ok) {
            throw new Error("Unable to load organization members.");
          }
          members = parseOrganizationMembers(organizationResponse.payload);
        }

        if (active) {
          setState({ status: "ready", profile, members });
        }
      } catch (error) {
        if (error instanceof SettingsUnauthorizedError) {
          router.replace("/login");
          return;
        }
        if (active) {
          setState({
            status: "error",
            kind: error instanceof SettingsFormatError ? "format" : "load",
          });
        }
      }
    }

    void loadSettings();
    return () => {
      active = false;
    };
  }, [attempt, router]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (confirmingOrgChange && !dialog.open) {
      dialog.showModal();
    } else if (!confirmingOrgChange && dialog.open) {
      dialog.close();
    }
  }, [confirmingOrgChange]);

  async function changeOrganization() {
    if (state.status !== "ready" || !selectedOrgId || changingOrg) {
      return;
    }

    setChangingOrg(true);
    setChangeError(false);
    try {
      const { response, payload } = await fetchApiPayload(
        `/api/v1/orgs/${encodeURIComponent(selectedOrgId)}/change`,
        { method: "POST" },
      );
      const body = isRecord(payload) ? payload : null;
      if (response.status === 401 || !response.ok || body?.success === false) {
        setChangeError(true);
        return;
      }
      window.location.reload();
    } catch {
      setChangeError(true);
    } finally {
      setChangingOrg(false);
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">{t("settingsTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("settingsDescription")}</p>
      </div>

      {state.status === "loading" && (
        <p role="status" className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          {t("settingsLoading")}
        </p>
      )}
      {state.status === "error" && (
        <div role="alert" className="rounded-xl border border-destructive/30 bg-card p-6">
          <p className="text-sm text-destructive">
            {state.kind === "format" ? t("settingsFormatError") : t("settingsLoadError")}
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
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("settingsProfileTitle")}</CardTitle>
              <CardDescription>{t("settingsProfileDescription")}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <InfoField label={t("username")} value={state.profile.username} />
              <InfoField label={t("settingsUserId")} value={state.profile.userId} />
              <InfoField label={t("settingsRole")} value={state.profile.role || "—"} />
              <InfoField label={t("settingsActiveOrganization")} value={state.profile.activeOrg?.name ?? "—"} />
              <InfoField label={t("settingsOrganizationId")} value={state.profile.activeOrg?.id ?? "—"} />
              {state.profile.orgs.length > 1 && (
                <div className="flex flex-col gap-2 sm:col-span-2 sm:max-w-md">
                  <label htmlFor="settings-organization" className="text-sm font-medium">
                    {t("settingsSwitchOrganization")}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <select
                      id="settings-organization"
                      value={selectedOrgId || state.profile.activeOrg?.id || ""}
                      onChange={(event) => setSelectedOrgId(event.target.value)}
                      className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm"
                    >
                      {state.profile.orgs.map((organization) => (
                        <option key={organization.id} value={organization.id}>
                          {organization.name}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={
                        changingOrg ||
                        (selectedOrgId || state.profile.activeOrg?.id) === state.profile.activeOrg?.id
                      }
                      onClick={() => {
                        setChangeError(false);
                        setConfirmingOrgChange(true);
                      }}
                    >
                      {t("settingsChangeOrganization")}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("settingsMembersTitle")}</CardTitle>
              <CardDescription>{t("settingsMembersDescription")}</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("username")}</TableHead>
                    <TableHead>{t("settingsRole")}</TableHead>
                    <TableHead>{t("settingsMemberStatus")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {state.members.length > 0 ? (
                    state.members.map((member) => (
                      <TableRow key={member.id}>
                        <TableCell>{member.username}</TableCell>
                        <TableCell>{member.role || "—"}</TableCell>
                        <TableCell>{member.active ? t("settingsMemberActive") : t("settingsMemberInactive")}</TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={3} className="py-8 text-center text-muted-foreground">
                        {t("settingsMembersEmpty")}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              <p className="mt-4 text-sm text-muted-foreground">{t("settingsLegacyAdminDescription")}</p>
              <a
                href="/admin"
                className="mt-3 inline-flex h-8 items-center rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted"
              >
                {t("settingsOpenLegacyAdmin")}
              </a>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("settingsLicenseTitle")}</CardTitle>
              <CardDescription>{t("settingsLicenseDescription")}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm leading-6">
              <p>{t("settingsLicenseNotice")}</p>
              <p>{t("settingsCopyrightNotice")}</p>
              <p className="flex flex-wrap gap-x-1">
                <span>{t("settingsSourceRepositories")}</span>
                <a
                  className="font-medium text-primary underline-offset-4 hover:underline"
                  href="https://github.com/Shuffle/Shuffle"
                  target="_blank"
                  rel="noreferrer"
                >
                  Shuffle
                </a>
                <span aria-hidden="true">·</span>
                <a
                  className="font-medium text-primary underline-offset-4 hover:underline"
                  href="https://github.com/nguyenhoangduo2ng/aisradar-soar"
                  target="_blank"
                  rel="noreferrer"
                >
                  AISRadar SOAR
                </a>
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="settings-org-confirm-title"
        onCancel={() => {
          setConfirmingOrgChange(false);
          setChangeError(false);
        }}
        onClose={() => setConfirmingOrgChange(false)}
        className="w-[calc(100%-2rem)] max-w-lg rounded-xl border border-border bg-background p-6 text-foreground shadow-xl backdrop:bg-black/50"
      >
        {state.status === "ready" && (
          <div className="space-y-4">
            <div>
              <h3 id="settings-org-confirm-title" className="text-lg font-semibold">
                {t("settingsConfirmOrganizationTitle")}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {t("settingsConfirmOrganizationDescription")}{" "}
                {state.profile.orgs.find((organization) => organization.id === selectedOrgId)?.name}
              </p>
            </div>
            {changeError && <p role="alert" className="text-sm text-destructive">{t("settingsChangeOrganizationError")}</p>}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={changingOrg}
                onClick={() => {
                  setConfirmingOrgChange(false);
                  setChangeError(false);
                }}
              >
                {t("cancel")}
              </Button>
              <Button type="button" disabled={changingOrg} onClick={() => void changeOrganization()}>
                {changingOrg ? t("settingsChangingOrganization") : t("settingsConfirmChange")}
              </Button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}

function InfoField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 break-all text-sm">{value}</p>
    </div>
  );
}
