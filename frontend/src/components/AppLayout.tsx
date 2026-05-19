import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const detranLogo = '/assets/detran-header-logo.svg'

function AppLayout() {
  const navigate = useNavigate()
  const { isAdmin, logout, user } = useAuth()

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="secured-shell">
      <header className="secure-header">
        <div className="secure-header__inner">
          <div className="secure-brand">
            <img src={detranLogo} alt="Detran-SP" className="secure-brand__logo" />
            <div>
              <p className="secure-brand__eyebrow">Acionamentos operacionais</p>
              <h1>Portal de patios</h1>
            </div>
          </div>

          <div className="secure-header__actions">
            <nav className="secure-nav" aria-label="Menu principal">
              <NavLink
                to="/home"
                className={({ isActive }) =>
                  isActive ? 'secure-nav__link active' : 'secure-nav__link'
                }
              >
                Home
              </NavLink>
              {isAdmin && (
                <NavLink
                  to="/configuracoes"
                  className={({ isActive }) =>
                    isActive ? 'secure-nav__link active' : 'secure-nav__link'
                  }
                >
                  Configuracoes
                </NavLink>
              )}
            </nav>

            <div className="secure-usercard">
              <span className="role-badge">{user?.role === 'admin' ? 'ADMIN' : 'PM'}</span>
              <div>
                <strong>{user?.email}</strong>
                <p>{isAdmin ? 'Acesso administrativo liberado' : 'Acesso inicial PM'}</p>
              </div>
              <button type="button" className="secondary-button" onClick={() => void handleLogout()}>
                Sair
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="secure-main">
        <Outlet />
      </main>
    </div>
  )
}

export default AppLayout
