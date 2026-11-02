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

export async function checkStaffAccess(userId: string): Promise<boolean> {
  // RLS permits this insert only for the single approved email and only for auth.uid().
  // ignoreDuplicates makes this safe to call on every session check.
  const { error: claimError } = await supabase
    .from("admin_users")
    .upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
  if (claimError) {
    console.error("Initial admin provisioning failed", claimError);
    throw new Error("We could not confirm your access. Please try again.");
  }

  const { data, error } = await supabase
    .from("admin_users")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error("Checking staff access failed", error);
    throw new Error("We could not confirm your access. Please try again.");
  }
  return data !== null;
}
