import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute, PublicOnlyRoute } from './components/auth/ProtectedRoute';
import { BackendColdStartBanner } from './components/common/BackendColdStartBanner';
import { LocationCheckinOverlay } from './components/location/LocationCheckinOverlay';
import { OnboardingWizard } from './components/onboarding/OnboardingWizard';
import { RoutineConfirmationOverlay } from './components/routine/RoutineConfirmationOverlay';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LocationCheckinProvider } from './contexts/LocationCheckinContext';
import { MusicPlayerProvider } from './contexts/MusicPlayerContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ForgotPassword } from './pages/ForgotPassword';
import { Chat } from './pages/Chat';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { NeuralMap } from './pages/NeuralMap';
import { Preferences } from './pages/Preferences';
import { Register } from './pages/Register';
import { ResetPassword } from './pages/ResetPassword';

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
            path="/"
            element={
              <ProtectedRoute requirePreferences>
                <Home />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
          <OnboardingGate />
          <LocationCheckinOverlay />
          <RoutineConfirmationOverlay />
          <BackendColdStartBanner />
            </LocationCheckinProvider>
          </BrowserRouter>
        </MusicPlayerProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}

export default App;
