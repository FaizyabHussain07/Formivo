import "server-only";

import { requireUserId } from "@/lib/auth/session";
import { getWorkspaceEntitlements } from "@/lib/billing/entitlements";
import { withTenant } from "@/lib/db/tenant";
import { AppError } from "@/lib/errors";

const EXPORT_ROW_LIMIT = 10_000;
const MAX_DATA_COLUMNS = 40;

export type ExportScope =
  | { kind: "developer"; workspaceId: string; formId?: string }
  | { kind: "client"; formId: string; clientUserId: string };

type ExportRow = {
  id: string;
  form_id: string;
  data: Record<string, unknown>;
  metadata: Record<string, unknown>;
  status: string;
  source_origin: string | null;
  created_at: string;
};

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** RFC 4180 field escaping; also neutralises spreadsheet formula injection. */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text = typeof value === "string" ? value : JSON.stringify(value);
  const neutralised = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${neutralised.replace(/"/g, '""')}"`;
}

function columnKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9_ .-]/g, "").slice(0, 60) || "field";
}

/**
 * CSV export for paid workspaces. The entitlement check runs here, on the server.
 * RLS decides which forms and submissions the caller may read.
 */
export async function buildSubmissionsCsv(scope: ExportScope): Promise<{
  filename: string;
  csv: string;
  rowCount: number;
}> {
  const userId = scope.kind === "client" ? scope.clientUserId : await requireUserId();
  let formIds: string[];
  let planAllowsExport = true;

  if (scope.kind === "developer") {
    const entitlements = await getWorkspaceEntitlements(scope.workspaceId);
    planAllowsExport = entitlements.canExportSubmissions;

    const forms = await withTenant(userId, async (client) => {
      const { rows } = await client.query<{ id: string }>(
        "select id from public.forms where workspace_id = $1",
        [scope.workspaceId],
      );
      return rows;
    });

    const owned = forms.map((form) => form.id);
    if (scope.formId && !owned.includes(scope.formId)) throw new AppError("FORM_NOT_FOUND");
    formIds = scope.formId ? [scope.formId] : owned;
  } else {
    formIds = [scope.formId];
  }

  const data = await withTenant(userId, async (client) => {
    if (formIds.length === 0)
      return { rows: [] as ExportRow[], forms: [] as { id: string; name: string }[] };

    const { rows } = await client.query<ExportRow>(
      `select id, form_id, data, metadata, status, source_origin, created_at
         from public.submissions
        where form_id = any($1::uuid[])
        order by created_at desc
        limit ${EXPORT_ROW_LIMIT}`,
      [formIds],
    );
    const forms = await client.query<{ id: string; name: string }>(
      "select id, name from public.forms where id = any($1::uuid[])",
      [formIds],
    );
    return { rows, forms: forms.rows };
  });

  if (data.forms.length === 0) {
    return { filename: "formivo-submissions.csv", csv: "", rowCount: 0 };
  }

  if (scope.kind === "client") {
    // Entitlement belongs to the workspace that owns the form, not to the viewer.
    const owner = await withTenant(userId, async (client) => {
      const { rows } = await client.query<{ workspace_id: string }>(
        "select workspace_id from public.forms where id = $1",
        [scope.formId],
      );
      return rows[0]?.workspace_id;
    });
    if (!owner) throw new AppError("FORM_NOT_FOUND");
    const entitlements = await getWorkspaceEntitlements(owner);
    planAllowsExport = entitlements.canExportSubmissions;
  }

  if (!planAllowsExport) {
    throw new AppError(
      "PLAN_LIMIT_REACHED",
      "CSV export is available on the Lite, Pro and Agency plans. Upgrade to export submissions.",
    );
  }

  const formNames = new Map(data.forms.map((form) => [form.id, form.name]));
  const records = data.rows;

  // Union of field names, in first-seen order, so the CSV is stable per export.
  const dataColumns: string[] = [];
  for (const row of records) {
    for (const key of Object.keys(asRecord(row.data))) {
      const column = columnKey(key);
      if (!dataColumns.includes(column) && dataColumns.length < MAX_DATA_COLUMNS) {
        dataColumns.push(column);
      }
    }
  }

  const header = [
    "submission_id",
    "form",
    "submitted_at",
    "status",
    "source_origin",
    ...dataColumns,
    "page_url",
  ];

  const lines = [header.map(csvCell).join(",")];
  for (const row of records) {
    const rowData = asRecord(row.data);
    const metadata = asRecord(row.metadata);
    const byColumn = new Map(
      Object.entries(rowData).map(([key, value]) => [columnKey(key), value]),
    );
    lines.push(
      [
        row.id,
        formNames.get(row.form_id) ?? "Unknown form",
        row.created_at,
        row.status,
        row.source_origin ?? "",
        ...dataColumns.map((column) => byColumn.get(column) ?? ""),
        typeof metadata.page_url === "string" ? metadata.page_url : "",
      ]
        .map(csvCell)
        .join(","),
    );
  }

  const scopeName =
    scope.formId && formNames.get(scope.formId)
      ? formNames.get(scope.formId)!
      : `workspace-${new Date().toISOString().slice(0, 10)}`;
  const filename = `formivo-${scopeName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)}.csv`;

  return { filename, csv: `${lines.join("\r\n")}\r\n`, rowCount: records.length };
}

export async function recordExport(input: {
  actorUserId: string;
  workspaceId: string | null;
  formId: string | null;
  rowCount: number;
  subject: "developer" | "client";
}): Promise<void> {
  await withTenant(input.actorUserId, async (client) => {
    await client.query(
      `insert into public.audit_logs (actor_user_id, workspace_id, action, target_type, target_id, metadata)
       values ($1, $2, 'submissions.exported', 'form', $3, $4::jsonb)`,
      [
        input.actorUserId,
        input.workspaceId,
        input.formId,
        JSON.stringify({ rows: input.rowCount, subject: input.subject }),
      ],
    );
  }).catch(() => undefined);
}
