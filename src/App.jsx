import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import TutorialPage from './pages/TutorialPage'
import PwaInstallTutorialPage from './pages/PwaInstallTutorialPage'
import RecordPage from './pages/RecordPage'
import SettingsPage from './pages/SettingsPage'
import DashboardPage from './pages/DashboardPage'
import { DashboardProvider } from './components/dashboard/DashboardProvider'
import { OfflineSyncProvider } from './context/OfflineSyncContext'

export default function App() {
  return (
    <OfflineSyncProvider>
      <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/tutorial"
        element={
          <ProtectedRoute>
            <TutorialPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/instalar"
        element={
          <ProtectedRoute requireTutorialSeen={true}>
            <PwaInstallTutorialPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/ajustes"
        element={
          <ProtectedRoute requireTutorialSeen={true} requirePwaTutorialSeen={true}>
            <SettingsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/panel"
        element={
          <ProtectedRoute requireTutorialSeen={true} requirePwaTutorialSeen={true} requireAdmin={true}>
            <DashboardProvider>
              <DashboardPage />
            </DashboardProvider>
          </ProtectedRoute>
        }
      />

      <Route
        path="/"
        element={
          <ProtectedRoute requireTutorialSeen={true} requirePwaTutorialSeen={true}>
            <RecordPage />
          </ProtectedRoute>
        }
      />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </OfflineSyncProvider>
  )
}
