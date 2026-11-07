import { supabase } from "../lib/supabase";

export async function signInStaff(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    console.error("Staff sign-in failed", error);
    throw new Error("The email or password is incorrect.");
  }
}

export async function signOutStaff(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) console.error("Staff sign-out failed", error);
}

export async function requestStaffPasswordReset(email: string, turnstileToken: string): Promise<void> {
  const response = await fetch("/api/staff-password-reset", {
    method: "POST",
    headers: { "content-type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ email, turnstileToken }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(result?.error || "We could not send the reset email. Please try again later.");
  }
}

export async function updateStaffPassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    console.error("Staff password update failed", error);
    throw new Error("We could not update your password. Please request a new reset link.");
  }
}

export async function checkStaffAccess(userId: string): Promise<boolean> {
  // Read first so already-provisioned staff do not need INSERT permission.
  // This is important because the bootstrap INSERT policy is intentionally
  // limited to the single approved initial administrator.
  const { data: existing, error: readError } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (readError) {
    console.error("Checking staff access failed", readError);
    throw new Error("We could not confirm your access. Please try again.");
  }
  if (existing) return true;

  // RLS allows only the approved initial administrator to self-claim.
  // Every other authenticated user remains denied by the database policy.
  const { error: claimError } = await supabase
    .from("admin_users")
    .upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });

  if (claimError) {
    if (claimError.code === "42501") return false;
    console.error("Initial admin provisioning failed", claimError);
    throw new Error("We could not confirm your access. Please try again.");
  }

  // Verify the claim through the same user-scoped SELECT policy before
  // granting access to the dashboard.
  const { data: claimed, error: verifyError } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (verifyError) {
    console.error("Verifying staff access failed", verifyError);
    throw new Error("We could not confirm your access. Please try again.");
  }
  return claimed !== null;
}
