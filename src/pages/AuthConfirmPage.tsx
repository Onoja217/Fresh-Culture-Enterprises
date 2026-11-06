import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Logo from "../components/Logo";
import Seo from "../components/Seo";
import { supabase } from "../lib/supabase";
import { updateStaffPassword } from "../services/auth";

type ConfirmationType = "email" | "recovery";

export default function AuthConfirmPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type");
  const type: ConfirmationType | null =
    rawType === "email" || rawType === "recovery" ? rawType : null;
  const [submitting, setSubmitting] = useState(false);
  const [verified, setVerified] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (!tokenHash || !type || submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const { error: verificationError } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type,
      });
      if (verificationError) throw verificationError;

      if (type === "recovery") {
        setVerified(true);
      } else {
        // Email verification does not grant staff authorization.
        navigate("/admin/login?confirmed=1", { replace: true });
      }
    } catch {
      setError("This link is invalid, expired, or has already been used. Request a new email and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (password.length < 12) {
      setError("Choose a password with at least 12 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await updateStaffPassword(password);
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      navigate("/admin/login?passwordUpdated=1", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not update your password. Request a new reset link.");
    } finally {
      setSubmitting(false);
    }
  };

  const validLink = Boolean(tokenHash && type);

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-5 py-16">
      <Seo title="Verify Email | Fresh Culture Enterprises" description="Verify your Fresh Culture staff account email." path="/auth/confirm" noIndex />
      <section className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg sm:p-10">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <h1 className="text-2xl">
          {verified ? "Choose a new password" : type === "recovery" ? "Continue password reset" : "Confirm your email address"}
        </h1>
        <p className="mt-3 text-sm text-neutral-600">
          {verified
            ? "Set a new password with at least 12 characters."
            : validLink
              ? "Tap the button below to securely complete this request. Opening this page alone will not use your one-time link."
              : "This verification link is incomplete. Request a fresh email to continue."}
        </p>
        {error && <div role="alert" className="mt-6 rounded-md border border-error-500/40 bg-error-50 px-4 py-3 text-left text-sm text-error-700">{error}</div>}
        {verified ? (
          <form onSubmit={handlePasswordUpdate} className="mt-8 space-y-5 text-left">
            <label className="block text-sm font-medium" htmlFor="new-password">New password</label>
            <input id="new-password" type="password" required minLength={12} autoComplete="new-password" className="input" value={password} onChange={(event) => setPassword(event.target.value)} />
            <label className="block text-sm font-medium" htmlFor="confirm-password">Confirm new password</label>
            <input id="confirm-password" type="password" required minLength={12} autoComplete="new-password" className="input" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
            <button type="submit" disabled={submitting} className="btn-navy w-full">{submitting ? "Updating..." : "Update password"}</button>
          </form>
        ) : validLink ? (
          <button type="button" onClick={handleConfirm} disabled={submitting} className="btn-navy mt-8 w-full">
            {submitting ? "Verifying..." : type === "recovery" ? "Continue to password reset" : "Confirm email"}
          </button>
        ) : (
          <Link to="/admin/login" className="btn-navy mt-8 block">Go to staff sign in</Link>
        )}
        <p className="mt-6 text-sm">
          <Link to="/admin/login" className="font-semibold text-primary-700 hover:underline">Back to staff sign in</Link>
        </p>
      </section>
    </main>
  );
}
