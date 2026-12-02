import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'

import { MainLayout } from '../layouts/MainLayout'
import { AdminPage } from '../pages/AdminPage'
import { CalendarPage } from '../pages/CalendarPage'
import { DirectoryPage } from '../pages/DirectoryPage'
import { LoginPage } from '../pages/LoginPage'
import { OfficesPage } from '../pages/OfficesPage'
import { SchedulePage } from '../pages/SchedulePage'
import { ProtectedRoute } from './ProtectedRoute'

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route index element={<DirectoryPage />} />
            <Route path="/schedule" element={<SchedulePage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/offices" element={<OfficesPage />} />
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
