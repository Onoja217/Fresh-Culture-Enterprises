import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useStaffSession } from "../../hooks/useStaffSession";
import LoadingScreen from "../LoadingScreen";
import { signOutStaff } from "../../services/auth";

export default function RequireAdmin({ children }: { children: ReactNode }) {
  const { status } = useStaffSession();

  if (status === "loading") return <LoadingScreen />;
  if (status === "signed-out") return <Navigate to="/admin/login" replace />;

  if (status === "not-authorised") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-neutral-50 p-6">
        <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl">Access not available</h1>
          <p className="mt-4 text-sm leading-relaxed text-neutral-600">
            This account does not have staff access to the dashboard. Please contact the website administrator.
          </p>
          <button type="button" onClick={() => signOutStaff()} className="btn-navy mt-8">
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
