import { lazy, Suspense, type ReactNode } from 'react';
import { HashRouter, MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { env } from '@/config/env';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { PreferencesProvider } from '@/context/PreferencesContext';
import { IssuesProvider } from '@/context/IssuesContext';
import { ToastProvider } from '@/context/ToastContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { PageLoader } from '@/components/shared/PageLoader';

const LandingPage = lazy(() => import('@/pages/LandingPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const SignupPage = lazy(() => import('@/pages/auth/SignupPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'));
const DashboardPage = lazy(() => import('@/pages/app/DashboardPage'));
const WorkflowsPage = lazy(() => import('@/pages/app/WorkflowsPage'));
const WorkflowDetailPage = lazy(() => import('@/pages/app/WorkflowDetailPage'));
const ExecutionsPage = lazy(() => import('@/pages/app/ExecutionsPage'));
const ExecutionDetailPage = lazy(() => import('@/pages/app/ExecutionDetailPage'));
const FailureCenterPage = lazy(() => import('@/pages/app/FailureCenterPage'));
const InsightsPage = lazy(() => import('@/pages/app/InsightsPage'));
const SettingsPage = lazy(() => import('@/pages/app/SettingsPage'));

// Embedded previews (e.g. a single-file build) can't rely on the URL hash, so
// VITE_ROUTER=memory keeps navigation in memory instead.
const Router = env.router === 'memory' ? MemoryRouter : HashRouter;

function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <>{children}</>;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  // Send a freshly signed-in user back to the page they originally requested.
  const from = (location.state as { from?: string } | null)?.from;
  return user ? <Navigate to={from?.startsWith('/app') ? from : '/app'} replace /> : <>{children}</>;
}

export function App() {
  return (
    <ErrorBoundary>
      <PreferencesProvider>
        <AuthProvider>
          <IssuesProvider>
            <ToastProvider>
              {/* HashRouter keeps deep links working on static hosts (e.g. GitHub Pages)
                  without server rewrites. Switch to BrowserRouter when a server is added. */}
              <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <Suspense fallback={<PageLoader fullscreen />}>
                  <Routes>
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
                    <Route path="/signup" element={<GuestOnly><SignupPage /></GuestOnly>} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route
                      path="/app"
                      element={
                        <RequireAuth>
                          <AppLayout />
                        </RequireAuth>
                      }
                    >
                      <Route index element={<Suspense fallback={<PageLoader />}><DashboardPage /></Suspense>} />
                      <Route path="workflows" element={<Suspense fallback={<PageLoader />}><WorkflowsPage /></Suspense>} />
                      <Route path="workflows/:workflowId" element={<Suspense fallback={<PageLoader />}><WorkflowDetailPage /></Suspense>} />
                      <Route path="executions" element={<Suspense fallback={<PageLoader />}><ExecutionsPage /></Suspense>} />
                      <Route path="executions/:executionId" element={<Suspense fallback={<PageLoader />}><ExecutionDetailPage /></Suspense>} />
                      <Route path="failures" element={<Suspense fallback={<PageLoader />}><FailureCenterPage /></Suspense>} />
                      <Route path="insights" element={<Suspense fallback={<PageLoader />}><InsightsPage /></Suspense>} />
                      <Route path="settings" element={<Suspense fallback={<PageLoader />}><SettingsPage /></Suspense>} />
                      <Route path="*" element={<NotFoundPage inApp />} />
                    </Route>
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
              </Router>
            </ToastProvider>
          </IssuesProvider>
        </AuthProvider>
      </PreferencesProvider>
    </ErrorBoundary>
  );
}
