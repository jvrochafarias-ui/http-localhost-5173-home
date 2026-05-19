import { useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../context/AuthContext'
import {
  DETRAN_EMAIL_DOMAIN,
  PM_EMAIL_DOMAIN,
  getStoredPatios,
  saveStoredPatios,
  type PatioConfig,
} from '../lib/storage'

function ConfigPage() {
  const { user } = useAuth()
  const [patios, setPatios] = useState<PatioConfig[]>([])
  const [newPatioName, setNewPatioName] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    setPatios(getStoredPatios())
  }, [])

  function persistPatios(nextPatios: PatioConfig[], successMessage: string) {
    saveStoredPatios(nextPatios)
    setPatios(nextPatios)
    setMessage(successMessage)
  }

  function handleAddPatio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const patioName = newPatioName.trim()

    if (!patioName) {
      setMessage('Informe o nome do patio.')
      return
    }

    const exists = patios.some(
      (patio) => patio.nome.toLowerCase() === patioName.toLowerCase(),
    )

    if (exists) {
      setMessage('Esse patio ja esta cadastrado.')
      return
    }

    persistPatios(
      [
        {
          id: crypto.randomUUID(),
          nome: patioName,
          blocked: false,
          createdAt: new Date().toISOString(),
        },
        ...patios,
      ],
      'Patio adicionado com sucesso.',
    )
    setNewPatioName('')
  }

  function handleTogglePatio(id: string) {
    persistPatios(
      patios.map((patio) =>
        patio.id === id ? { ...patio, blocked: !patio.blocked } : patio,
      ),
      'Status do patio atualizado.',
    )
  }

  function handleRemovePatio(id: string) {
    persistPatios(
      patios.filter((patio) => patio.id !== id),
      'Patio removido com sucesso.',
    )
  }

  return (
    <div className="config-page">
      <section className="page-intro">
        <div>
          <p className="eyebrow">Administracao</p>
          <h2>Configuracoes do acesso</h2>
          <p>
            O perfil agora e definido automaticamente pelo dominio institucional:
            {` ${PM_EMAIL_DOMAIN}`} entra como PM e {` ${DETRAN_EMAIL_DOMAIN}`} entra
            como ADMIN.
          </p>
        </div>
        <div className="config-highlight">
          <span>Administrador logado</span>
          <strong>{user?.email}</strong>
        </div>
      </section>

      {message && <div className="message">{message}</div>}

      <div className="config-grid">
        <section className="panel">
          <div className="section-heading">
            <p className="eyebrow">Permissoes</p>
            <h3>Politica institucional</h3>
          </div>

          <div className="settings-list">
            <article className="settings-item">
              <div>
                <strong>{PM_EMAIL_DOMAIN}</strong>
                <p>Perfil PM, acesso somente a tela inicial.</p>
              </div>
              <span className="role-badge">PM</span>
            </article>
            <article className="settings-item">
              <div>
                <strong>{DETRAN_EMAIL_DOMAIN}</strong>
                <p>Perfil ADMIN, acesso completo e configuracoes futuras.</p>
              </div>
              <span className="role-badge">ADMIN</span>
            </article>
          </div>
        </section>

        <section className="panel">
          <div className="section-heading">
            <p className="eyebrow">Patios</p>
            <h3>Controle local de patios</h3>
          </div>

          <form className="inline-form" onSubmit={handleAddPatio}>
            <input
              type="text"
              placeholder="Nome do patio"
              value={newPatioName}
              onChange={(event) => setNewPatioName(event.target.value)}
            />
            <button type="submit">Adicionar</button>
          </form>

          <div className="settings-list">
            {patios.map((patio) => (
              <article className="settings-item" key={patio.id}>
                <div>
                  <strong>{patio.nome}</strong>
                  <p>{patio.blocked ? 'Bloqueado' : 'Liberado'}</p>
                </div>
                <div className="settings-item__actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => handleTogglePatio(patio.id)}
                  >
                    {patio.blocked ? 'Desbloquear' : 'Bloquear'}
                  </button>
                  <button type="button" onClick={() => handleRemovePatio(patio.id)}>
                    Remover
                  </button>
                </div>
              </article>
            ))}
            {!patios.length && (
              <p className="empty-state">
                Nenhum patio local cadastrado. Adicione patios para controle rapido.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

export default ConfigPage
