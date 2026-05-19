import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  clearStoredSession,
  getStoredSession,
  isAuthorizedInstitutionalEmail,
  isValidEmail,
  normalizeEmail,
  saveStoredSession,
  STORAGE_KEYS,
  type AuthUser,
} from '../lib/storage'

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000').replace(
  /\/$/,
  '',
)

type RequestCodeResponse = {
  email: string
  role: AuthUser['role']
  expiresInSeconds: number
  message: string
  developmentCode?: string
}

type VerifyCodeResponse = {
  accessToken: string
  usuario: AuthUser
}

type MeResponse = {
  usuario: AuthUser
}

type AuthContextValue = {
  user: AuthUser | null
  token: string | null
  isAdmin: boolean
  isAuthenticated: boolean
  isCheckingSession: boolean
  requestCode: (email: string) => Promise<RequestCodeResponse>
  verifyCode: (email: string, code: string) => Promise<AuthUser>
  logout: () => Promise<void>
  refreshSession: () => Promise<AuthUser | null>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

async function authFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}/api/v1${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    const message = Array.isArray(body.message)
      ? body.message.join(' ')
      : body.message
    throw new Error(message ?? `Erro HTTP ${response.status}`)
  }

  return response.json() as Promise<T>
}

function validateEmail(email: string) {
  const normalizedEmail = normalizeEmail(email)

  if (!isValidEmail(normalizedEmail)) {
    throw new Error('Informe um e-mail valido.')
  }

  if (!isAuthorizedInstitutionalEmail(normalizedEmail)) {
    throw new Error('Apenas e-mails institucionais autorizados podem acessar o sistema.')
  }

  return normalizedEmail
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessionToken, setSessionToken] = useState<string | null>(
    () => getStoredSession()?.accessToken ?? null,
  )
  const [user, setUser] = useState<AuthUser | null>(() => getStoredSession()?.user ?? null)
  const [isCheckingSession, setIsCheckingSession] = useState(Boolean(sessionToken))

  async function requestCode(email: string) {
    const normalizedEmail = validateEmail(email)

    return authFetch<RequestCodeResponse>('/auth/request-code', {
      method: 'POST',
      body: JSON.stringify({ email: normalizedEmail }),
    })
  }

  async function verifyCode(email: string, code: string) {
    const normalizedEmail = validateEmail(email)
    const cleanCode = code.trim()

    if (!/^\d{6}$/.test(cleanCode)) {
      throw new Error('Informe o codigo de 6 digitos.')
    }

    const result = await authFetch<VerifyCodeResponse>('/auth/verify-code', {
      method: 'POST',
      body: JSON.stringify({ email: normalizedEmail, code: cleanCode }),
    })

    saveStoredSession({
      accessToken: result.accessToken,
      user: result.usuario,
    })
    setSessionToken(result.accessToken)
    setUser(result.usuario)

    return result.usuario
  }

  async function refreshSession() {
    const stored = getStoredSession()

    if (!stored) {
      clearStoredSession()
      setSessionToken(null)
      setUser(null)
      return null
    }

    try {
      const result = await authFetch<MeResponse>('/auth/me', {
        headers: {
          Authorization: `Bearer ${stored.accessToken}`,
        },
      })
      const refreshed = {
        accessToken: stored.accessToken,
        user: result.usuario,
      }
      saveStoredSession(refreshed)
      setSessionToken(refreshed.accessToken)
      setUser(refreshed.user)
      return refreshed.user
    } catch {
      clearStoredSession()
      setSessionToken(null)
      setUser(null)
      return null
    }
  }

  async function logout() {
    const token = sessionToken ?? getStoredSession()?.accessToken

    if (token) {
      await authFetch('/auth/logout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }).catch(() => undefined)
    }

    clearStoredSession()
    setSessionToken(null)
    setUser(null)
  }

  useEffect(() => {
    let active = true

    async function restoreSession() {
      setIsCheckingSession(true)
      await refreshSession()

      if (active) {
        setIsCheckingSession(false)
      }
    }

    void restoreSession()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    function syncAcrossTabs(event: StorageEvent) {
      if (event.key && event.key !== STORAGE_KEYS.authSession) {
        return
      }

      const stored = getStoredSession()
      setSessionToken(stored?.accessToken ?? null)
      setUser(stored?.user ?? null)
    }

    window.addEventListener('storage', syncAcrossTabs)
    return () => window.removeEventListener('storage', syncAcrossTabs)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token: sessionToken,
      isAdmin: user?.role === 'admin',
      isAuthenticated: Boolean(user && sessionToken),
      isCheckingSession,
      requestCode,
      verifyCode,
      logout,
      refreshSession,
    }),
    [user, sessionToken, isCheckingSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider.')
  }

  return context
}
