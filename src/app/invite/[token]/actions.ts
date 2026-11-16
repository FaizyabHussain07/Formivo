"use server";

import { redirect } from "next/navigation";

import { ensureAccountForSession, getSessionUser } from "@/lib/auth/viewer";
import { errorMessage } from "@/lib/errors";
import { acceptInvitation, findInvitationByToken } from "@/lib/invitations/service";

export type AcceptState = { error?: string };

export async function acceptInvitationAction(
  _prev: AcceptState,
  formData: FormData,
): Promise<AcceptState> {
  const token = String(formData.get("token") ?? "").trim();
  if (!token) return { error: "This invitation link is invalid." };

  const user = await getSessionUser();
  if (!user?.email) {
    redirect(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);
  }

  // Validate the invitation before the account is bootstrapped. Bootstrapping first made
  // a brand-new signup arriving on a broken link a client-only account, which it could
  // never undo.
  const invitation = await findInvitationByToken(token);
  if (!invitation) {
    return { error: "This invitation link is not valid. Ask the developer for a new one." };
  }
  if (invitation.status === "accepted") {
    return { error: "This invitation has already been accepted." };
  }
  if (invitation.status !== "pending") {
    return { error: "This invitation was revoked. Ask the developer to invite you again." };
  }
  if (invitation.isExpired) {
    return { error: "This invitation has expired. Ask the developer to send a new one." };
  }
  if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
    return {
      error: "Sign in with the email address this invitation was sent to.",
    };
  }

  try {
    // Accepting an invitation never creates a developer workspace: the account becomes
    // (or stays) a client and only gains read access to this one form.
    await ensureAccountForSession(user, `/invite/${token}`);
    await acceptInvitation({ token, userId: user.id, userEmail: user.email });
  } catch (error) {
    return { error: errorMessage(error) };
  }

  redirect("/client");
}
