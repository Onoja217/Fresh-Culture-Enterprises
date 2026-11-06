import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import Logo from "../../components/Logo";
import FormField from "../../components/forms/FormField";
import LoadingScreen from "../../components/LoadingScreen";
import Seo from "../../components/Seo";
import { supabase } from "../../lib/supabase";
import { updateStaffPassword } from "../../services/auth";

type RecoveryState = "checking" | "ready" | "missing" | "updated";

export default function AdminResetPasswordPage() {
  const navigate = useNavigate();
  const [recoveryState, setRecoveryState] = useState<RecoveryState>("checking");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let recoveryEventReceived = false;

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) {
        recoveryEventReceived = true;
        setRecoveryState("ready");
      }
    });

    // A regular signed-in session is not proof of a password-reset link.
    // Only Supabase's PASSWORD_RECOVERY event may authorize this screen.
    // If a user refreshes after that event has been consumed, they can request
    // a fresh link rather than reusing an ordinary authenticated session.
    void supabase.auth.getSession().then(() => {
      if (active && !recoveryEventReceived) setRecoveryState("missing");
    }).catch(() => {
      if (active && !recoveryEventReceived) setRecoveryState("missing");
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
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
      setRecoveryState("updated");
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        setError("Your password was updated, but we could not close the recovery session. Please sign out before continuing.");
        return;
      }
      navigate("/admin/login", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not update your password. Please request a new reset link.");
    } finally {
      setSubmitting(false);
    }
  };

  if (recoveryState === "checking") return <LoadingScreen />;

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-5 py-16">
      <Seo title="Choose a New Password | Fresh Culture Enterprises" description="Set a new staff account password." path="/admin/reset-password" noIndex />
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg sm:p-10">
        <div className="mb-8 flex justify-center"><Logo /></div>
        {recoveryState === "missing" ? (
          <>
            <h1 className="text-center text-2xl">Reset link unavailable</h1>
            <p className="mt-3 text-center text-sm text-neutral-600">This password reset link is invalid or has expired. Request a new link to continue.</p>
            <Link to="/admin/forgot-password" className="btn-navy mt-8 block text-center">Request another link</Link>
          </>
        ) : (
          <>
            <h1 className="text-center text-2xl">Choose a new password</h1>
            <p className="mt-2 text-center text-sm text-neutral-600">Use at least 12 characters for your new staff account password.</p>
            {error && <div role="alert" className="mt-6 rounded-md border border-error-500/40 bg-error-50 px-4 py-3 text-sm text-error-700">{error}</div>}
            {recoveryState === "updated" && !error ? (
              <div role="status" className="mt-6 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">Your password has been updated.</div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-8 space-y-5">
                <FormField id="new-password" label="New password">
                  <input id="new-password" type="password" required minLength={12} autoComplete="new-password" className="input" value={password} onChange={(event) => setPassword(event.target.value)} />
                </FormField>
                <FormField id="confirm-password" label="Confirm new password">
                  <input id="confirm-password" type="password" required minLength={12} autoComplete="new-password" className="input" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
                </FormField>
                <button type="submit" className="btn-navy w-full" disabled={submitting}>{submitting ? "Updating..." : "Update password"}</button>
              </form>
            )}
          </>
        )}
        <p className="mt-6 text-center text-sm">
          <Link to="/admin/login" className="font-semibold text-primary-700 hover:underline">Back to staff sign in</Link>
        </p>
      </section>
    </main>
  );
}
