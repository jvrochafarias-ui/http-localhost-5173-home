import { Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout'
import PrivateRoute from './components/PrivateRoute'
import { useAuth } from './context/AuthContext'
import ConfigPage from './pages/ConfigPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import './App.css'

function RootRedirect() {
  const { user } = useAuth()

  return <Navigate to={user ? '/home' : '/login'} replace />
}

function LoginRoute() {
  const { user } = useAuth()

  return user ? <Navigate to="/home" replace /> : <LoginPage />
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginRoute />} />

      <Route element={<PrivateRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/home" element={<HomePage />} />

          <Route element={<PrivateRoute allowedRoles={['admin']} />}>
            <Route path="/configuracoes" element={<ConfigPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  )
}

export default App
