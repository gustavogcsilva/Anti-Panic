import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AnxietyPreventionPopup } from './components/anxiety/AnxietyPreventionPopup';
import { ProtectedRoute, PublicOnlyRoute } from './components/auth/ProtectedRoute';
import { BiaFollowUpOverlay } from './components/chat/BiaFollowUpOverlay';
import { BackendColdStartBanner } from './components/common/BackendColdStartBanner';
import { LocationCheckinOverlay } from './components/location/LocationCheckinOverlay';
import { OnboardingWizard } from './components/onboarding/OnboardingWizard';
import { RoutineConfirmationOverlay } from './components/routine/RoutineConfirmationOverlay';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LocationCheckinProvider } from './contexts/LocationCheckinContext';
import { MusicPlayerProvider } from './contexts/MusicPlayerContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ForgotPassword } from './pages/ForgotPassword';
import { Home } from './pages/Home';
import { Landing } from './pages/Landing';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { ResetPassword } from './pages/ResetPassword';

// Lazy-loading de módulos pesados (Three.js na Rede Neural 3D, Chat e Preferências)
const Chat = lazy(() => import('./pages/Chat').then((m) => ({ default: m.Chat })));
const NeuralMap = lazy(() =>
  import('./pages/NeuralMap').then((m) => ({ default: m.NeuralMap }))
);
const Preferences = lazy(() =>
  import('./pages/Preferences').then((m) => ({ default: m.Preferences }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050B18] text-xs font-semibold text-cyan-300">
      Carregando módulo do Respira...
    </div>
  );
}

function HomeOrLanding() {
  const { isLoading, isAuthenticated, hasPreferences } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#EDF6FF] px-6 text-center">
        <div className="h-12 w-12 animate-pulse rounded-full bg-sky-500/30 p-2">
          <div className="h-full w-full rounded-full bg-sky-600" />
        </div>
        <p className="mt-4 text-sm font-medium text-sky-900">
          Preparando seu espaço seguro...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Landing />;
  }

  if (!hasPreferences) {
    return <Navigate to="/preferences" replace />;
  }

  return <Home />;
}

function OnboardingGate() {
  const { isAuthenticated, isLoading, onboardingCompleted, user } = useAuth();
  const [dismissedForUserId, setDismissedForUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setDismissedForUserId(null);
    }
  }, [isAuthenticated]);

  const shouldOpen =
    isAuthenticated &&
    !isLoading &&
    !onboardingCompleted &&
    Boolean(user?.id) &&
    dismissedForUserId !== user?.id;

  return (
    <OnboardingWizard
      isOpen={shouldOpen}
      onClose={() => setDismissedForUserId(user?.id ?? 'dismissed')}
      onCompleted={() => setDismissedForUserId(user?.id ?? 'completed')}
    />
  );
}

export function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <MusicPlayerProvider>
          <BrowserRouter>
            <LocationCheckinProvider>
              <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <Login />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <Register />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <PublicOnlyRoute>
                <ForgotPassword />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/reset-password"
            element={
              <PublicOnlyRoute>
                <ResetPassword />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/preferences"
            element={
              <ProtectedRoute>
                <Preferences />
              </ProtectedRoute>
            }
          />
          <Route
            path="/chat"
            element={
              <ProtectedRoute>
                <Chat />
              </ProtectedRoute>
            }
          />
          <Route
            path="/neural"
            element={
              <ProtectedRoute>
                <NeuralMap />
              </ProtectedRoute>
            }
          />
          <Route
            path="/rede-neural"
            element={
              <ProtectedRoute>
                <NeuralMap />
              </ProtectedRoute>
            }
          />
          <Route
            path="/welcome"
            element={
              <PublicOnlyRoute>
                <Landing />
              </PublicOnlyRoute>
            }
          />
          <Route path="/" element={<HomeOrLanding />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
              </Suspense>
          <OnboardingGate />
          <LocationCheckinOverlay />
          <RoutineConfirmationOverlay />
          <BiaFollowUpOverlay />
          <AnxietyPreventionPopup />
          <BackendColdStartBanner />
            </LocationCheckinProvider>
          </BrowserRouter>
        </MusicPlayerProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}

export default App;
