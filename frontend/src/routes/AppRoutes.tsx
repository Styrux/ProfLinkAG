import { BrowserRouter, Route, Routes } from 'react-router-dom'

import { MainLayout } from '../layouts/MainLayout'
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
        <Route element={<MainLayout />}>
          <Route index element={<DirectoryPage />} />
          <Route path="/schedule" element={<SchedulePage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/offices" element={<OfficesPage />} />
          <Route path="/login" element={<LoginPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/admin" element={<div className="rounded-xl bg-white p-8 text-slate-700">Admin area stub</div>} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
