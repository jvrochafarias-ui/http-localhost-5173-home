export type UserRole = 'pm' | 'admin'

export type AuthUser = {
  email: string
  role: UserRole
  nome: string
  loginAt: string
}

export type AuthSession = {
  accessToken: string
  user: AuthUser
}

export type PatioConfig = {
  id: string
  nome: string
  blocked: boolean
  createdAt: string
}

export const PM_EMAIL_DOMAIN = '@policiamilitar.sp.gov.br'
export const DETRAN_EMAIL_DOMAIN = '@detran.sp.gov.br'

export const STORAGE_KEYS = {
  authSession: 'acionamentos.auth.session',
  patios: 'acionamentos.config.patios',
} as const

function canUseStorage() {
  return typeof window !== 'undefined'
}

function safeParse<T>(value: string | null, fallback: T): T {
  if (!value) {
    return fallback
  }

  try {
    return JSON.parse(value) as T
  } catch {
    return fallback
  }
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

export function isAuthorizedInstitutionalEmail(email: string) {
  const normalizedEmail = normalizeEmail(email)

  return (
    normalizedEmail.endsWith(PM_EMAIL_DOMAIN) ||
    normalizedEmail.endsWith(DETRAN_EMAIL_DOMAIN)
  )
}

export function getStoredPatios() {
  if (!canUseStorage()) {
    return []
  }

  const raw = safeParse<unknown[]>(window.localStorage.getItem(STORAGE_KEYS.patios), [])

  return raw.filter((item): item is PatioConfig => {
    if (!item || typeof item !== 'object') {
      return false
    }

    const candidate = item as Partial<PatioConfig>
    return (
      typeof candidate.id === 'string' &&
      typeof candidate.nome === 'string' &&
      typeof candidate.blocked === 'boolean' &&
      typeof candidate.createdAt === 'string'
    )
  })
}

export function saveStoredPatios(patios: PatioConfig[]) {
  if (!canUseStorage()) {
    return
  }

  window.localStorage.setItem(STORAGE_KEYS.patios, JSON.stringify(patios))
}

export function getStoredSession() {
  if (!canUseStorage()) {
    return null
  }

  const session = safeParse<unknown>(
    window.localStorage.getItem(STORAGE_KEYS.authSession),
    null,
  )

  if (!session || typeof session !== 'object') {
    return null
  }

  const candidate = session as Partial<AuthSession>
  const user = candidate.user as Partial<AuthUser> | undefined

  if (
    typeof candidate.accessToken !== 'string' ||
    !user ||
    typeof user.email !== 'string' ||
    typeof user.nome !== 'string' ||
    typeof user.loginAt !== 'string' ||
    (user.role !== 'pm' && user.role !== 'admin')
  ) {
    return null
  }

  return {
    accessToken: candidate.accessToken,
    user: {
      email: normalizeEmail(user.email),
      role: user.role,
      nome: user.nome,
      loginAt: user.loginAt,
    },
  } satisfies AuthSession
}

export function getStoredAuthToken() {
  return getStoredSession()?.accessToken ?? null
}

export function saveStoredSession(session: AuthSession) {
  if (!canUseStorage()) {
    return
  }

  window.localStorage.setItem(
    STORAGE_KEYS.authSession,
    JSON.stringify({
      accessToken: session.accessToken,
      user: {
        ...session.user,
        email: normalizeEmail(session.user.email),
      },
    } satisfies AuthSession),
  )
}

export function clearStoredSession() {
  if (!canUseStorage()) {
    return
  }

  window.localStorage.removeItem(STORAGE_KEYS.authSession)
}
