type RecordValue = Record<string, unknown>;

export type SettingsOrganization = {
  id: string;
  name: string;
};

export type SettingsMember = {
  id: string;
  username: string;
  role: string;
  active: boolean;
};

export type SettingsProfile = {
  userId: string;
  username: string;
  role: string;
  activeOrg: SettingsOrganization | null;
  orgs: SettingsOrganization[];
};

export class SettingsFormatError extends Error {}

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getField(record: RecordValue, ...keys: string[]): unknown {
  for (const key of keys) {
    if (key in record) {
      return record[key];
    }
  }
  return undefined;
}

function safeText(value: unknown, limit = 200): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const text = value.trim().slice(0, limit);
  return text || null;
}

function parseOrganization(value: unknown): SettingsOrganization | null {
  if (!isRecord(value)) {
    return null;
  }
  const id = safeText(getField(value, "id", "Id"));
  const name = safeText(getField(value, "name", "Name"), 120);
  return id && name ? { id, name } : null;
}

export function parseSettingsProfile(value: unknown): SettingsProfile {
  if (!isRecord(value)) {
    throw new SettingsFormatError();
  }

  const data = isRecord(value.data) ? value.data : value;
  const activeOrgRecord = getField(data, "active_org", "activeOrg", "ActiveOrg");
  let activeOrg = parseOrganization(activeOrgRecord);
  const activeOrgRole = isRecord(activeOrgRecord)
    ? safeText(getField(activeOrgRecord, "role", "Role"), 80)
    : null;
  const orgValues = getField(data, "orgs", "Orgs");
  const orgs = Array.isArray(orgValues)
    ? orgValues
        .slice(0, 100)
        .map(parseOrganization)
        .filter((org): org is SettingsOrganization => org !== null)
    : [];
  if (!activeOrg) {
    const orgId =
      safeText(getField(data, "org_id", "orgId", "OrgId")) ??
      (typeof activeOrgRecord === "string" ? safeText(activeOrgRecord) : null);
    const orgValue = getField(data, "org", "Org");
    const orgFallback = parseOrganization(orgValue);
    const orgName = typeof orgValue === "string" ? safeText(orgValue, 120) : null;
    activeOrg =
      orgs.find((org) => org.id === orgId) ??
      (orgFallback && (!orgId || orgFallback.id === orgId) ? orgFallback : null) ??
      (orgId && orgName ? { id: orgId, name: orgName } : null) ??
      orgs[0] ??
      null;
  }
  const role =
    safeText(getField(data, "role", "Role"), 80) ??
    activeOrgRole ??
    (getField(data, "admin", "Admin") === true || getField(data, "admin", "Admin") === "true"
      ? "admin"
      : "");

  return {
    userId: safeText(getField(data, "id", "Id", "userId", "UserId")) ?? "",
    username: safeText(getField(data, "username", "Username"), 120) ?? "",
    role,
    activeOrg,
    orgs,
  };
}

export function parseOrganizationMembers(value: unknown): SettingsMember[] {
  if (!isRecord(value)) {
    throw new SettingsFormatError();
  }

  const organization = isRecord(value.data)
    ? value.data
    : isRecord(value.organization)
      ? value.organization
      : value;
  const memberValues = getField(organization, "users", "Users", "members", "Members");
  if (!Array.isArray(memberValues)) {
    throw new SettingsFormatError();
  }

  const members: SettingsMember[] = [];
  for (const entry of memberValues.slice(0, 500)) {
    if (!isRecord(entry)) {
      continue;
    }
    const id = safeText(getField(entry, "id", "Id", "userId", "UserId"));
    const username = safeText(getField(entry, "username", "Username"), 120);
    const role = safeText(getField(entry, "role", "Role"), 80);
    const active = getField(entry, "active", "Active");
    if (!id || !username || typeof active !== "boolean") {
      continue;
    }
    members.push({ id, username, role: role ?? "", active });
  }
  return members;
}
