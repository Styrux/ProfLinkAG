import { Navigate, Outlet } from 'react-router-dom'

import { useAuth } from '../hooks/useAuth'
import type { UserRole } from '../types/auth'

export function ProtectedRoute({ role }: { role?: UserRole }) {
  const { isAuthenticated, isLoading, user } = useAuth()

  if (isLoading)
    return (
      <p role="status" className="p-8 text-center">
        Checking your session...
      </p>
    )
  if (!isAuthenticated) return <Navigate to="/" replace state={{ openLogin: true }} />
  if (role && user?.role !== role) return <Navigate to="/directory" replace />

  return <Outlet />
}
