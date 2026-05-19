import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { UserRole } from '../lib/storage'

type PrivateRouteProps = {
  allowedRoles?: UserRole[]
}

function PrivateRoute({ allowedRoles }: PrivateRouteProps) {
  const location = useLocation()
  const { isCheckingSession, user } = useAuth()

  if (isCheckingSession) {
    return <div className="route-loading">Verificando sessao...</div>
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/home" replace />
  }

  return <Outlet />
}

export default PrivateRoute
