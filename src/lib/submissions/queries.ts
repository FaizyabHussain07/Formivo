import "server-only";

import { requireUserId } from "@/lib/auth/session";
import { withTenant } from "@/lib/db/tenant";
import { AppError } from "@/lib/errors";

export const LEAD_STATUSES = [
  "new",
  "read",
  "contacted",
  "qualified",
  "converted",
  "archived",
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  new: "New",
  read: "Read",
  contacted: "Contacted",
  qualified: "Qualified",
  converted: "Converted",
  archived: "Archived",
};

export function isLeadStatus(value: string): value is LeadStatus {
  return (LEAD_STATUSES as readonly string[]).includes(value);
}

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export type SubmissionRow = {
  id: string;
  formId: string;
  formName: string;
  data: Record<string, JsonValue>;
  metadata: Record<string, JsonValue>;
  status: LeadStatus;
  sourceOrigin: string | null;
  createdAt: string;
  updatedAt: string;
};

type RawSubmission = {
  id: string;
  form_id: string;
  data: Record<string, JsonValue>;
  metadata: Record<string, JsonValue>;
  status: string;
  source_origin: string | null;
  created_at: string;
  updated_at: string;
};

function asRecord(value: unknown): Record<string, JsonValue> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, JsonValue>)
    : {};
}

function mapRow(row: RawSubmission, formNames: Map<string, string>): SubmissionRow {
  return {
    id: row.id,
    formId: row.form_id,
    formName: formNames.get(row.form_id) ?? "Unknown form",
    data: asRecord(row.data),
    metadata: asRecord(row.metadata),
    status: isLeadStatus(row.status) ? row.status : "new",
    sourceOrigin: row.source_origin,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getWorkspaceFormNames(workspaceId: string): Promise<Map<string, string>> {
  const userId = await requireUserId();
  const rows = await withTenant(userId, async (client) => {
    const { rows } = await client.query<{ id: string; name: string }>(
      "select id, name from public.forms where workspace_id = $1",
      [workspaceId],
    );
    return rows;
  });
  return new Map(rows.map((form) => [form.id, form.name]));
}

export type ListSubmissionsParams = {
  workspaceId: string;
  formId?: string;
  status?: LeadStatus | "all";
  search?: string;
  page?: number;
  limit?: number;
  sort?: "newest" | "oldest";
};

export type ListSubmissionsResult = {
  items: SubmissionRow[];
  total: number;
  page: number;
  limit: number;
  hasNextPage: boolean;
};

function sanitizeSearch(value: string): string {
  return value
    .trim()
    .slice(0, 100)
    .replace(/[%,()*\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function listWorkspaceSubmissions(
  params: ListSubmissionsParams,
): Promise<ListSubmissionsResult> {
  const userId = await requireUserId();
  const page = Math.max(1, Math.min(params.page ?? 1, 10_000));
  const limit = Math.max(1, Math.min(params.limit ?? 20, 100));

  const formNames = await getWorkspaceFormNames(params.workspaceId);
  if (formNames.size === 0) {
    return { items: [], total: 0, page, limit, hasNextPage: false };
  }

  let formIds = [...formNames.keys()];
  if (params.formId) {
    if (!formNames.has(params.formId)) throw new AppError("FORM_NOT_FOUND");
    formIds = [params.formId];
  }

  const search = params.search ? sanitizeSearch(params.search) : "";
  const ascending = params.sort === "oldest";
  const offset = (page - 1) * limit;

  const { rows, total } = await withTenant(userId, async (client) => {
    const filters: string[] = ["form_id = any($1::uuid[])"];
    const values: unknown[] = [formIds];

    if (params.status && params.status !== "all") {
      values.push(params.status);
      filters.push(`status = $${values.length}`);
    }
    if (search) {
      values.push(`%${search}%`);
      filters.push(`(search_text ilike $${values.length} or data::text ilike $${values.length})`);
    }

    const where = filters.join(" and ");
    const countResult = await client.query<{ count: string }>(
      `select count(*)::text as count from public.submissions where ${where}`,
      values,
    );

    values.push(limit, offset);
    const pageResult = await client.query<RawSubmission>(
      `select id, form_id, data, metadata, status, source_origin, created_at, updated_at
         from public.submissions
        where ${where}
        order by created_at ${ascending ? "asc" : "desc"}
        limit $${values.length - 1} offset $${values.length}`,
      values,
    );

    return { rows: pageResult.rows, total: Number(countResult.rows[0]?.count ?? 0) };
  });

  return {
    items: rows.map((row) => mapRow(row, formNames)),
    total,
    page,
    limit,
    hasNextPage: offset + limit < total,
  };
}

const SUBMISSION_COLUMNS =
  "id, form_id, data, metadata, status, source_origin, created_at, updated_at";

export async function getSubmissionForWorkspace(
  submissionId: string,
  workspaceId: string,
): Promise<SubmissionRow> {
  const userId = await requireUserId();
  const result = await withTenant(userId, async (client) => {
    const { rows } = await client.query<
      RawSubmission & { form_name: string; form_workspace: string }
    >(
      `select s.id, s.form_id, s.data, s.metadata, s.status, s.source_origin,
              s.created_at, s.updated_at, f.name as form_name, f.workspace_id as form_workspace
         from public.submissions s
         join public.forms f on f.id = s.form_id
        where s.id = $1`,
      [submissionId],
    );
    return rows[0] ?? null;
  });

  if (!result || result.form_workspace !== workspaceId) throw new AppError("LEAD_NOT_FOUND");
  return mapRow(result, new Map([[result.form_id, result.form_name]]));
}

export async function updateSubmissionStatus(input: {
  submissionId: string;
  workspaceId: string;
  userId: string;
  status: LeadStatus;
}): Promise<void> {
  const submission = await getSubmissionForWorkspace(input.submissionId, input.workspaceId);

  await withTenant(input.userId, async (client) => {
    await client.query(
      "update public.submissions set status = $1, updated_at = now() where id = $2",
      [input.status, input.submissionId],
    );
    await client.query(
      `insert into public.audit_logs (actor_user_id, workspace_id, action, target_type, target_id, metadata)
       values ($1, $2, 'submission.status_changed', 'submission', $3, $4::jsonb)`,
      [
        input.userId,
        input.workspaceId,
        input.submissionId,
        JSON.stringify({ from: submission.status, to: input.status }),
      ],
    );
  });
}

/** Submission scoped to a form whose access has already been authorized. */
export async function getSubmissionForForm(
  submissionId: string,
  formId: string,
): Promise<SubmissionRow> {
  const userId = await requireUserId();
  const result = await withTenant(userId, async (client) => {
    const { rows } = await client.query<RawSubmission & { form_name: string }>(
      `select s.id, s.form_id, s.data, s.metadata, s.status, s.source_origin,
              s.created_at, s.updated_at, f.name as form_name
         from public.submissions s
         join public.forms f on f.id = s.form_id
        where s.id = $1 and s.form_id = $2`,
      [submissionId, formId],
    );
    return rows[0] ?? null;
  });

  if (!result) throw new AppError("LEAD_NOT_FOUND");
  return mapRow(result, new Map([[result.form_id, result.form_name]]));
}

export type SubmissionActivityPoint = { date: string; count: number };

export async function getWorkspaceSubmissionStats(
  workspaceId: string,
  activityDays = 14,
): Promise<{
  total: number;
  newCount: number;
  thisMonth: number;
  latest: SubmissionRow[];
  activity: SubmissionActivityPoint[];
}> {
  const userId = await requireUserId();
  const formNames = await getWorkspaceFormNames(workspaceId);
  const emptyActivity = buildActivity(new Map(), activityDays);
  if (formNames.size === 0) {
    return { total: 0, newCount: 0, thisMonth: 0, latest: [], activity: emptyActivity };
  }

  const formIds = [...formNames.keys()];
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  const activityStart = new Date(
    Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()),
  );
  activityStart.setUTCDate(activityStart.getUTCDate() - (activityDays - 1));

  const result = await withTenant(userId, async (client) => {
    const totals = await client.query<{ total: string; fresh: string; month: string }>(
      `select count(*)::text as total,
              count(*) filter (where status = 'new')::text as fresh,
              count(*) filter (where created_at >= $2)::text as month
         from public.submissions
        where form_id = any($1::uuid[])`,
      [formIds, monthStart.toISOString()],
    );
    const latest = await client.query<RawSubmission>(
      `select ${SUBMISSION_COLUMNS} from public.submissions
        where form_id = any($1::uuid[])
        order by created_at desc limit 5`,
      [formIds],
    );
    const activity = await client.query<{ day: string; count: string }>(
      `select to_char(date_trunc('day', created_at), 'YYYY-MM-DD') as day, count(*)::text as count
         from public.submissions
        where form_id = any($1::uuid[]) and created_at >= $2
        group by 1`,
      [formIds, activityStart.toISOString()],
    );
    return { totals: totals.rows[0], latest: latest.rows, activity: activity.rows };
  });

  return {
    total: Number(result.totals?.total ?? 0),
    newCount: Number(result.totals?.fresh ?? 0),
    thisMonth: Number(result.totals?.month ?? 0),
    latest: result.latest.map((row) => mapRow(row, formNames)),
    activity: buildActivity(
      new Map(result.activity.map((row) => [row.day, Number(row.count)])),
      activityDays,
    ),
  };
}

/** Every day in the window is present, so the chart keeps an even baseline. */
function buildActivity(counts: Map<string, number>, days: number): SubmissionActivityPoint[] {
  const points: SubmissionActivityPoint[] = [];
  const today = new Date();
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - (days - 1));
  for (let offset = 0; offset < days; offset += 1) {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + offset);
    const key = date.toISOString().slice(0, 10);
    points.push({ date: key, count: counts.get(key) ?? 0 });
  }
  return points;
}
