import { useCallback, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import Logo from "../../components/Logo";
import FormField from "../../components/forms/FormField";
import Seo from "../../components/Seo";
import PasswordResetChallenge from "../../components/PasswordResetChallenge";
import { requestStaffPasswordReset } from "../../services/auth";

export default function AdminForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleToken = useCallback((token: string) => setTurnstileToken(token), []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await requestStaffPasswordReset(email.trim(), turnstileToken);
      setSent(true);
    } catch (err) {
      setTurnstileToken("");
      setError(err instanceof Error ? err.message : "We could not send the reset email. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-5 py-16">
      <Seo title="Reset Staff Password | Fresh Culture Enterprises" description="Request a staff password reset." path="/admin/forgot-password" noIndex />
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg sm:p-10">
        <div className="mb-8 flex justify-center"><Logo /></div>
        <h1 className="text-center text-2xl">Reset your password</h1>
        <p className="mt-2 text-center text-sm text-neutral-600">
          Enter your staff account email address and we will send a password reset link if an account is registered.
        </p>
        {sent ? (
          <div role="status" className="mt-8 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            If an account exists for that address, a password reset email is on its way. Check your inbox and spam folder.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {error && <div role="alert" className="rounded-md border border-error-500/40 bg-error-50 px-4 py-3 text-sm text-error-700">{error}</div>}
            <FormField id="reset-email" label="Email address">
              <input id="reset-email" type="email" required autoComplete="email" className="input" value={email} onChange={(event) => setEmail(event.target.value)} />
            </FormField>
            <PasswordResetChallenge onToken={handleToken} />
            <button type="submit" className="btn-navy w-full" disabled={submitting || !email.trim() || !turnstileToken}>
              {submitting ? "Sending..." : "Send reset link"}
            </button>
          </form>
        )}
        <p className="mt-6 text-center text-sm">
          <Link to="/admin/login" className="font-semibold text-primary-700 hover:underline">Back to staff sign in</Link>
        </p>
      </section>
    </main>
  );
}
