export type AppAuthenticationParameter = {
  name: string;
  required: boolean;
};

export type IntegratedApp = {
  id: string;
  name: string;
  description: string;
  appVersion: string;
  isValid: boolean | null;
  tags: string[];
  actionCount: number;
  authenticationParameters: AppAuthenticationParameter[];
};

export type AppAuthentication = {
  id: string;
  appId: string;
  appName: string;
  label: string;
  active: boolean;
  created: string | number | null;
  edited: string | number | null;
  fieldKeys: string[];
};

export class AppsFormatError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, limit: number): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function dateValue(value: unknown): string | number | null {
  if (typeof value === "string") {
    return value.slice(0, 80);
  }
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function parseApp(value: unknown): IntegratedApp | null {
  if (!isRecord(value)) {
    return null;
  }

  const id = text(value.id, 120);
  const name = text(value.name, 120);
  if (!id || !name) {
    return null;
  }

  const authentication = isRecord(value.authentication) ? value.authentication : null;
  const parameters = Array.isArray(authentication?.parameters)
    ? authentication.parameters
        .filter(isRecord)
        .flatMap((parameter) => {
          const parameterName = text(parameter.name, 120);
          return parameterName
            ? [{ name: parameterName, required: parameter.required === true }]
            : [];
        })
    : [];
  const tags = Array.isArray(value.tags)
    ? value.tags.map((tag) => text(tag, 80)).filter(Boolean)
    : [];

  return {
    id,
    name,
    description: text(value.description, 240),
    appVersion: text(value.app_version, 80),
    isValid: typeof value.is_valid === "boolean" ? value.is_valid : null,
    tags,
    actionCount: Array.isArray(value.actions) ? value.actions.length : 0,
    authenticationParameters: parameters,
  };
}

export function parseApps(value: unknown): IntegratedApp[] {
  const entries = Array.isArray(value)
    ? value
    : isRecord(value) && Array.isArray(value.apps)
      ? value.apps
      : null;
  if (!entries) {
    throw new AppsFormatError();
  }
  return entries.flatMap((entry) => {
    const app = parseApp(entry);
    return app ? [app] : [];
  });
}

function parseAuthentication(value: unknown): AppAuthentication | null {
  if (!isRecord(value)) {
    return null;
  }

  const id = text(value.id, 120);
  const appId = text(value.app_id, 120);
  const appName = text(value.app_name, 120);
  const label = text(value.label, 120);
  if (!id || !appId) {
    return null;
  }

  const fields = Array.isArray(value.fields) ? value.fields : [];
  const fieldKeys = fields.flatMap((field) => {
    if (!isRecord(field)) {
      return [];
    }
    const key = text(field.key, 120);
    return key ? [key] : [];
  });

  return {
    id,
    appId,
    appName,
    label,
    active: value.active === true,
    created: dateValue(value.created),
    edited: dateValue(value.edited),
    fieldKeys,
  };
}

export function parseAppAuthentications(value: unknown): AppAuthentication[] {
  if (!isRecord(value) || value.success !== true || !Array.isArray(value.data)) {
    throw new AppsFormatError();
  }
  return value.data.flatMap((entry) => {
    const authentication = parseAuthentication(entry);
    return authentication ? [authentication] : [];
  });
}
