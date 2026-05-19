import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const portalBanner = '/assets/detran-banner.png'

type LoginLocationState = {
  from?: {
    pathname?: string
  }
}

function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { requestCode, verifyCode } = useAuth()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const nextPath =
    (location.state as LoginLocationState | null)?.from?.pathname ?? '/home'

  async function handleRequestCode(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    setSubmitting(true)
    setError(null)
    setMessage(null)

    try {
      const result = await requestCode(email)
      setStep('code')
      setCode('')
      setMessage(
        `${result.message} Ele expira em ${Math.floor(
          result.expiresInSeconds / 60,
        )} minutos.${
          result.developmentCode
            ? ` Codigo de desenvolvimento: ${result.developmentCode}.`
            : ''
        }`,
      )
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Nao foi possivel enviar o codigo.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  async function handleVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      await verifyCode(email, code)
      navigate(nextPath, { replace: true })
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Nao foi possivel validar o codigo.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <section className="login-hero">
        <img src={portalBanner} alt="" className="login-hero__image" />
        <div className="login-hero__content">
          <p className="eyebrow">Detran-SP integrado</p>
          <h1>Controle de acesso operacional</h1>
          <p>
            Entre com e-mail institucional e valide o codigo temporario enviado
            para sua caixa corporativa.
          </p>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-panel__header">
          <p className="eyebrow">Login</p>
          <h2>Acesso ao sistema</h2>
          <p>
            E-mails @policiamilitar.sp.gov.br entram como PM. E-mails
            @detran.sp.gov.br entram como administradores.
          </p>
        </div>

        {step === 'email' ? (
          <form className="login-form" onSubmit={handleRequestCode}>
            <label htmlFor="email">E-mail corporativo</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="nome@detran.sp.gov.br"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />

            {error && <div className="message message-error">{error}</div>}

            <button type="submit" disabled={submitting}>
              {submitting ? 'Enviando...' : 'Enviar codigo'}
            </button>
          </form>
        ) : (
          <form className="login-form" onSubmit={handleVerifyCode}>
            <label htmlFor="code">Codigo/token</label>
            <input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
              }
            />

            {message && <div className="message">{message}</div>}
            {error && <div className="message message-error">{error}</div>}

            <button type="submit" disabled={submitting}>
              {submitting ? 'Validando...' : 'Validar codigo'}
            </button>
            <button
              type="button"
              className="secondary-button"
              disabled={submitting}
              onClick={() => void handleRequestCode()}
            >
              Reenviar codigo
            </button>
            <button
              type="button"
              className="ghost-button"
              disabled={submitting}
              onClick={() => {
                setStep('email')
                setCode('')
                setMessage(null)
                setError(null)
              }}
            >
              Alterar e-mail
            </button>
          </form>
        )}
      </section>
    </div>
  )
}

export default LoginPage
