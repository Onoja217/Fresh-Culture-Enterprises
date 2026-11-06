import { lazy, Suspense, type ReactNode } from "react";
import { Route, Routes } from "react-router-dom";
import SiteLayout from "./layouts/SiteLayout";
import RequireAdmin from "./components/admin/RequireAdmin";
import LoadingScreen from "./components/LoadingScreen";

const HomePage = lazy(() => import("./pages/HomePage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const ServicesPage = lazy(() => import("./pages/ServicesPage"));
const ServiceDetailPage = lazy(() => import("./pages/ServiceDetailPage"));
const ProjectsPage = lazy(() => import("./pages/ProjectsPage"));
const ProjectDetailPage = lazy(() => import("./pages/ProjectDetailPage"));
const QuotePage = lazy(() => import("./pages/QuotePage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));
const AuthConfirmPage = lazy(() => import("./pages/AuthConfirmPage"));
const AdminLoginPage = lazy(() => import("./pages/admin/AdminLoginPage"));
const AdminForgotPasswordPage = lazy(() => import("./pages/admin/AdminForgotPasswordPage"));
const AdminResetPasswordPage = lazy(() => import("./pages/admin/AdminResetPasswordPage"));
const AdminDashboardPage = lazy(() => import("./pages/admin/AdminDashboardPage"));

function withSuspense(element: ReactNode) {
  return <Suspense fallback={<LoadingScreen />}>{element}</Suspense>;
}

export default function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route path="/" element={withSuspense(<HomePage />)} />
        <Route path="/about" element={withSuspense(<AboutPage />)} />
        <Route path="/services" element={withSuspense(<ServicesPage />)} />
        <Route path="/services/:slug" element={withSuspense(<ServiceDetailPage />)} />
        <Route path="/projects" element={withSuspense(<ProjectsPage />)} />
        <Route path="/projects/:slug" element={withSuspense(<ProjectDetailPage />)} />
        <Route path="/quote" element={withSuspense(<QuotePage />)} />
        <Route path="/contact" element={withSuspense(<ContactPage />)} />
        <Route path="/privacy" element={withSuspense(<LegalPage kind="privacy" />)} />
        <Route path="/terms" element={withSuspense(<LegalPage kind="terms" />)} />
        <Route path="*" element={withSuspense(<NotFoundPage />)} />
      </Route>
      <Route path="/auth/confirm" element={withSuspense(<AuthConfirmPage />)} />
      <Route path="/admin/login" element={withSuspense(<AdminLoginPage />)} />
      <Route path="/admin/forgot-password" element={withSuspense(<AdminForgotPasswordPage />)} />
      <Route path="/admin/reset-password" element={withSuspense(<AdminResetPasswordPage />)} />
      <Route
        path="/admin"
        element={withSuspense(
          <RequireAdmin>
            <AdminDashboardPage />
          </RequireAdmin>,
        )}
      />
    </Routes>
  );
}
