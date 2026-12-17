import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import { MainLayout } from '../layouts/MainLayout'
import { AdminPage } from '../pages/AdminPage'
import { CalendarPage } from '../pages/CalendarPage'
import { DirectoryPage } from '../pages/DirectoryPage'
import { LoginPlaceholderPage } from '../pages/LoginPlaceholderPage'
import { LandingPage } from '../pages/LandingPage'
import { MessagesPage } from '../pages/MessagesPage'
import { OfficesPage } from '../pages/OfficesPage'
import { ResetPasswordPage } from '../pages/ResetPasswordPage'
import { SchedulePage } from '../pages/SchedulePage'
import { ProtectedRoute } from './ProtectedRoute'

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route
          path="/privacy-terms"
          element={<LoginPlaceholderPage title="Privacy Statement & Terms and Condition" />}
        />
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route path="/directory" element={<DirectoryPage />} />
            <Route path="/schedule" element={<SchedulePage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/offices" element={<OfficesPage />} />
            <Route path="/messages" element={<MessagesPage />} />
            <Route element={<ProtectedRoute role="admin" />}>
              <Route path="/admin" element={<AdminPage />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
