import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import TutorialPage from './pages/TutorialPage'
import PwaInstallTutorialPage from './pages/PwaInstallTutorialPage'
import RecordPage from './pages/RecordPage'
import SettingsPage from './pages/SettingsPage'
import DashboardPage from './pages/DashboardPage'
import ConsentPage from './pages/ConsentPage'
import GuardianConsentConfirmationPage from './pages/GuardianConsentConfirmationPage'
import PrivacyPolicyPage from './pages/PrivacyPolicyPage'
import FamiliesInfoPage from './pages/FamiliesInfoPage'
import { DashboardProvider } from './components/dashboard/DashboardProvider'
import { OfflineSyncProvider } from './context/OfflineSyncContext'

export default function App() {
  return (
    <OfflineSyncProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/privacidad" element={<PrivacyPolicyPage />} />
        <Route path="/familias" element={<FamiliesInfoPage />} />
        <Route path="/confirmar-tutor" element={<GuardianConsentConfirmationPage />} />

        <Route
          path="/consentimiento"
          element={
            <ProtectedRoute>
              <ConsentPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/tutorial"
          element={
            <ProtectedRoute requireConsent>
              <TutorialPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/instalar"
          element={
            <ProtectedRoute requireTutorialSeen={true} requireConsent>
              <PwaInstallTutorialPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/ajustes"
          element={
            <ProtectedRoute requireTutorialSeen={true} requirePwaTutorialSeen={true} requireConsent>
              <SettingsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/panel"
          element={
            <ProtectedRoute requireTutorialSeen={true} requirePwaTutorialSeen={true} requireAdmin={true} requireConsent>
              <DashboardProvider>
                <DashboardPage />
              </DashboardProvider>
            </ProtectedRoute>
          }
        />

        <Route
          path="/"
          element={
            <ProtectedRoute requireTutorialSeen={true} requirePwaTutorialSeen={true} requireConsent>
              <RecordPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </OfflineSyncProvider>
  )
}
