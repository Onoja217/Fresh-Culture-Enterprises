import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Loader as Loader2 } from "lucide-react";
import Logo from "../../components/Logo";
import FormField from "../../components/forms/FormField";
import LoadingScreen from "../../components/LoadingScreen";
import { useStaffSession } from "../../hooks/useStaffSession";
import { signInStaff } from "../../services/auth";
import Seo from "../../components/Seo";

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const confirmationComplete = searchParams.get("confirmed") === "1";
  const passwordUpdated = searchParams.get("passwordUpdated") === "1";
  const { status } = useStaffSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === "loading") return <LoadingScreen />;
  if (status === "authorised") return <Navigate to="/admin" replace />;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter your email address and password.");
      return;
    }
    setSubmitting(true);
    try {
      await signInStaff(email.trim(), password);
      navigate("/admin", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-5 py-16">
      <Seo title="Staff Sign In | Fresh Culture Enterprises" description="Staff sign-in." path="/admin/login" noIndex />
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg sm:p-10">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <h1 className="text-center text-2xl">Staff sign in</h1>
        {(confirmationComplete || passwordUpdated) && (
          <div role="status" className="mt-5 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            {confirmationComplete ? "Your email has been confirmed. You can now sign in." : "Your password has been updated. You can now sign in."}
          </div>
        )}
        <p className="mt-2 text-center text-sm text-neutral-600">Use the account provided by the administrator.</p>

        <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-5">
          {error && (
            <div role="alert" className="rounded-md border border-error-500/40 bg-error-50 px-4 py-3 text-sm font-medium text-error-700">
              {error}
            </div>
          )}
          <FormField id="admin-email" label="Email address">
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              className="input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </FormField>
          <FormField id="admin-password" label="Password">
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              className="input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </FormField>
          <button type="submit" className="btn-navy w-full" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>
        <p className="mt-5 text-center text-sm">
          <Link to="/admin/forgot-password" className="font-semibold text-primary-700 hover:underline">
            Forgot your password?
          </Link>
        </p>
      </div>
    </div>
  );
}
