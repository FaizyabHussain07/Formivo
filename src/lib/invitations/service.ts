import "server-only";

import { z } from "zod";

import { requireUserId } from "@/lib/auth/session";
import { assertCanAddViewer, getWorkspaceEntitlements } from "@/lib/billing/entitlements";
import { withTenant, withoutContext } from "@/lib/db/tenant";
import { invitationEmail, sendEmail } from "@/lib/email/resend";
import { AppError, mapDatabaseError } from "@/lib/errors";
import { generateToken, hashInvitationToken } from "@/lib/security/tokens";

const emailSchema = z.email("Enter a valid email address.");

const INVITATION_DAYS = 7;

export type InvitationRecord = {
  id: string;
  formId: string;
  formName: string;
  email: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  acceptedAt: string | null;
};

export type ClientAccessRecord = {
  permissionId: string;
  formId: string;
  formName: string;
  clientUserId: string;
  clientEmail: string | null;
  grantedAt: string;
};

export type InviteResult = {
  invitationId: string;
  inviteUrl: string;
  emailSent: boolean;
  emailFailureReason?: string;
  expiresAt: string;
};

export async function createInvitation(input: {
  workspaceId: string;
  workspaceName: string;
  formId: string;
  email: string;
  invitedByUserId: string;
  appUrl: string;
}): Promise<InviteResult> {
  const parsedEmail = emailSchema.safeParse(input.email.trim().toLowerCase());
  if (!parsedEmail.success) {
    throw new AppError("VALIDATION_ERROR", "Enter a valid email address.", {
      email: "Enter a valid email address.",
    });
  }
  const email = parsedEmail.data;

  const form = await withTenant(input.invitedByUserId, async (client) => {
    const { rows } = await client.query<{ id: string; name: string }>(
      "select id, name from public.forms where id = $1 and workspace_id = $2",
      [input.formId, input.workspaceId],
    );
    return rows[0] ?? null;
  });
  if (!form) throw new AppError("FORM_NOT_FOUND");

  // "Already has access" is per invited person, never per form.
  const existingAccess = await withTenant(input.invitedByUserId, async (client) => {
    const { rows } = await client.query<{ id: string }>(
      `select p.id
         from public.form_client_permissions p
         join public.profiles pr on pr.user_id = p.client_user_id
        where p.form_id = $1 and p.revoked_at is null and lower(pr.email) = $2
        limit 1`,
      [form.id, email],
    );
    return rows[0] ?? null;
  });
  if (existingAccess) throw new AppError("ALREADY_HAS_ACCESS");

  const pending = await withTenant(input.invitedByUserId, async (client) => {
    const { rows } = await client.query<{ id: string; expires_at: string }>(
      `select id, expires_at from public.client_invitations
        where form_id = $1 and invited_email = $2 and status = 'pending'`,
      [form.id, email],
    );
    return rows[0] ?? null;
  });

  await assertCanAddViewer(input.workspaceId);

  const token = generateToken(32);
  const tokenHash = hashInvitationToken(token);
  const expiresAt = new Date(Date.now() + INVITATION_DAYS * 86_400_000);
  const existingPending = Boolean(pending && new Date(pending.expires_at) > new Date());

  let invitationId: string;
  try {
    invitationId = await withTenant(input.invitedByUserId, async (client) => {
      if (pending && existingPending) {
        // Re-inviting rotates the token: the newest email always works.
        await client.query(
          `update public.client_invitations
              set token_hash = $1, expires_at = $2, invited_by_user_id = $3
            where id = $4 and status = 'pending'`,
          [tokenHash, expiresAt.toISOString(), input.invitedByUserId, pending.id],
        );
        return pending.id;
      }

      const { rows } = await client.query<{ id: string }>(
        `insert into public.client_invitations
           (form_id, invited_email, token_hash, invited_by_user_id, expires_at)
         values ($1, $2, $3, $4, $5)
         returning id`,
        [form.id, email, tokenHash, input.invitedByUserId, expiresAt.toISOString()],
      );
      return rows[0]!.id;
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("23505") || message.includes("duplicate key")) {
      throw new AppError("ALREADY_INVITED");
    }
    throw new AppError("INTERNAL_ERROR", message);
  }

  const inviteUrl = `${input.appUrl.replace(/\/+$/, "")}/invite/${token}`;
  const emailContent = invitationEmail({
    formName: form.name,
    workspaceName: input.workspaceName,
    inviteUrl,
    expiresAt,
    appUrl: input.appUrl,
  });
  const delivery = await sendEmail({ to: email, ...emailContent });

  await withTenant(input.invitedByUserId, async (client) => {
    await client.query(
      `insert into public.audit_logs (actor_user_id, workspace_id, action, target_type, target_id, metadata)
       values ($1, $2, $3, 'form', $4, $5::jsonb)`,
      [
        input.invitedByUserId,
        input.workspaceId,
        existingPending ? "invitation.resent" : "invitation.created",
        form.id,
        JSON.stringify({ invitation_id: invitationId }),
      ],
    );
  });

  return {
    invitationId,
    inviteUrl,
    emailSent: delivery.sent,
    emailFailureReason: delivery.sent ? undefined : delivery.reason,
    expiresAt: expiresAt.toISOString(),
  };
}

export async function listWorkspaceInvitations(workspaceId: string): Promise<InvitationRecord[]> {
  const userId = await requireUserId();
  const rows = await withTenant(userId, async (client) => {
    const { rows } = await client.query<{
      id: string;
      form_id: string;
      form_name: string;
      invited_email: string;
      status: string;
      expires_at: string;
      created_at: string;
      accepted_at: string | null;
    }>(
      `select i.id, i.form_id, f.name as form_name, i.invited_email, i.status,
              i.expires_at, i.created_at, i.accepted_at
         from public.client_invitations i
         join public.forms f on f.id = i.form_id
        where f.workspace_id = $1
        order by i.created_at desc`,
      [workspaceId],
    );
    return rows;
  });

  return rows.map((row) => ({
    id: row.id,
    formId: row.form_id,
    formName: row.form_name,
    email: row.invited_email,
    status:
      row.status === "pending" && new Date(row.expires_at) <= new Date() ? "expired" : row.status,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    acceptedAt: row.accepted_at,
  }));
}

export async function listWorkspaceClientAccess(
  workspaceId: string,
): Promise<ClientAccessRecord[]> {
  const userId = await requireUserId();
  const rows = await withTenant(userId, async (client) => {
    const { rows } = await client.query<{
      id: string;
      form_id: string;
      form_name: string;
      client_user_id: string;
      client_email: string | null;
      granted_at: string;
    }>(
      `select p.id, p.form_id, f.name as form_name, p.client_user_id,
              pr.email as client_email, p.granted_at
         from public.form_client_permissions p
         join public.forms f on f.id = p.form_id
         left join public.profiles pr on pr.user_id = p.client_user_id
        where f.workspace_id = $1 and p.revoked_at is null
        order by p.granted_at desc`,
      [workspaceId],
    );
    return rows;
  });

  return rows.map((row) => ({
    permissionId: row.id,
    formId: row.form_id,
    formName: row.form_name,
    clientUserId: row.client_user_id,
    clientEmail: row.client_email,
    grantedAt: row.granted_at,
  }));
}

export async function revokeInvitation(input: {
  invitationId: string;
  workspaceId: string;
  userId: string;
}): Promise<void> {
  const invitation = await withTenant(input.userId, async (client) => {
    const { rows } = await client.query<{ id: string; form_id: string; status: string }>(
      `select i.id, i.form_id, i.status
         from public.client_invitations i
         join public.forms f on f.id = i.form_id
        where i.id = $1 and f.workspace_id = $2`,
      [input.invitationId, input.workspaceId],
    );
    return rows[0] ?? null;
  });
  if (!invitation) throw new AppError("INVITATION_NOT_FOUND");
  if (invitation.status !== "pending") {
    throw new AppError("INVALID_REQUEST", "Only pending invitations can be revoked.");
  }

  await withTenant(input.userId, async (client) => {
    await client.query(
      `update public.client_invitations set status = 'revoked', revoked_at = now()
        where id = $1 and status = 'pending'`,
      [invitation.id],
    );
    await client.query(
      `insert into public.audit_logs (actor_user_id, workspace_id, action, target_type, target_id, metadata)
       values ($1, $2, 'invitation.revoked', 'form', $3, $4::jsonb)`,
      [
        input.userId,
        input.workspaceId,
        invitation.form_id,
        JSON.stringify({ invitation_id: invitation.id }),
      ],
    );
  });
}

export async function revokeClientAccess(input: {
  permissionId: string;
  workspaceId: string;
  userId: string;
}): Promise<void> {
  const permission = await withTenant(input.userId, async (client) => {
    const { rows } = await client.query<{
      id: string;
      form_id: string;
      revoked_at: string | null;
    }>(
      `select p.id, p.form_id, p.revoked_at
         from public.form_client_permissions p
         join public.forms f on f.id = p.form_id
        where p.id = $1 and f.workspace_id = $2`,
      [input.permissionId, input.workspaceId],
    );
    return rows[0] ?? null;
  });
  if (!permission || permission.revoked_at) throw new AppError("NOT_FOUND");

  await withTenant(input.userId, async (client) => {
    await client.query(
      "update public.form_client_permissions set revoked_at = now() where id = $1 and revoked_at is null",
      [permission.id],
    );
    await client.query(
      `insert into public.audit_logs (actor_user_id, workspace_id, action, target_type, target_id, metadata)
       values ($1, $2, 'client_access.revoked', 'form', $3, $4::jsonb)`,
      [
        input.userId,
        input.workspaceId,
        permission.form_id,
        JSON.stringify({ permission_id: permission.id }),
      ],
    );
  });
}

export type InvitationLookup = {
  invitationId: string;
  formId: string;
  formName: string;
  workspaceName: string;
  email: string;
  status: string;
  expiresAt: string;
  isExpired: boolean;
};

export async function findInvitationByToken(token: string): Promise<InvitationLookup | null> {
  if (!token || token.length < 20 || token.length > 200) return null;
  const tokenHash = hashInvitationToken(token);

  const data = await withoutContext(async (client) => {
    const { rows } = await client.query<{
      data: {
        invitation_id: string;
        form_id: string;
        form_name: string;
        workspace_name: string;
        email: string;
        status: string;
        expires_at: string;
      } | null;
    }>("select public.find_invitation_by_token($1) as data", [tokenHash]);
    return rows[0]?.data ?? null;
  });
  if (!data) return null;

  return {
    invitationId: data.invitation_id,
    formId: data.form_id,
    formName: data.form_name,
    workspaceName: data.workspace_name,
    email: data.email,
    status: data.status,
    expiresAt: data.expires_at,
    isExpired: new Date(data.expires_at) <= new Date(),
  };
}

export async function acceptInvitation(input: {
  token: string;
  userId: string;
  userEmail: string;
}): Promise<{ formId: string }> {
  const tokenHash = hashInvitationToken(input.token);

  const formId = await withoutContext(async (client) => {
    const { rows } = await client.query<{ form_id: string }>(
      "select form_id from public.client_invitations where token_hash = $1",
      [tokenHash],
    );
    const invitationFormId = rows[0]?.form_id;
    if (!invitationFormId) return null;

    const { rows: formRows } = await client.query<{ workspace_id: string }>(
      "select workspace_id from public.forms where id = $1",
      [invitationFormId],
    );
    const workspaceId = formRows[0]?.workspace_id;
    if (!workspaceId) return null;

    const entitlements = await getWorkspaceEntitlements(workspaceId);

    const { rows: accepted } = await client.query<{ result: { form_id?: string } }>(
      "select public.accept_client_invitation($1, $2, $3, $4) as result",
      [tokenHash, input.userId, input.userEmail, entitlements.plan.viewers],
    );
    return accepted[0]?.result?.form_id ?? invitationFormId;
  });

  if (!formId) throw new AppError("INVITATION_NOT_FOUND");
  return { formId };
}

export { mapDatabaseError };
