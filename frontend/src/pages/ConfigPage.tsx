import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useAuth } from '../context/AuthContext'
import { DETRAN_EMAIL_DOMAIN, getStoredAuthToken } from '../lib/storage'
import '../App.css'

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '')

type Municipio = {
  id: number
  nome_municipio: string
  uf: string
}

type PatioAdmin = {
  id: number
  nome_patio: string
  cnpj: string
  municipio?: string | null
  id_municipio: number
  contato_primario?: string | null
  email?: string | null
  status: 'ATIVO' | 'INATIVO' | 'SUSPENSO'
  convenio: boolean
  municipio_convenio?: string | null
  id_municipio_convenio?: number
}

type PatioForm = {
  nome_patio: string
  id_municipio: string
  cnpj: string
  contato_primario: string
  email: string
  convenio: boolean
  id_municipio_convenio: string
  status: 'ATIVO' | 'INATIVO' | 'SUSPENSO'
}

type SortColumn = 'nome_patio' | 'municipio' | 'cnpj' | 'status' | 'convenio'

const initialForm: PatioForm = {
  nome_patio: '',
  id_municipio: '',
  cnpj: '',
  contato_primario: '',
  email: '',
  convenio: false,
  id_municipio_convenio: '',
  status: 'ATIVO',
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getStoredAuthToken()
  const response = await fetch(`${apiBaseUrl}/api/v1${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
    ...options,
  })

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.message ?? `Erro HTTP ${response.status}`)
  }

  return response.json() as Promise<T>
}

function ConfigPage() {
  const { user } = useAuth()
  const [patios, setPatios] = useState<PatioAdmin[]>([])
  const [municipios, setMunicipios] = useState<Municipio[]>([])
  const [search, setSearch] = useState('')
  const [onlyConveniados, setOnlyConveniados] = useState(false)
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ATIVO' | 'TRAVADO'>('ALL')
  const [sortBy, setSortBy] = useState<SortColumn>('nome_patio')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const [message, setMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [newPatio, setNewPatio] = useState<PatioForm>(initialForm)
  const [editPatio, setEditPatio] = useState<PatioAdmin | null>(null)
  const [editForm, setEditForm] = useState<PatioForm>(initialForm)
  const [createModalOpen, setCreateModalOpen] = useState(false)

  useEffect(() => {
    void loadData()
  }, [])

  async function loadData() {
    setLoading(true)
    setMessage(null)

    try {
      const [municipiosData, patiosData] = await Promise.all([
        api<Municipio[]>('/cadastros/municipios'),
        api<PatioAdmin[]>('/cadastros/patios'),
      ])
      setMunicipios(municipiosData)
      setPatios(patiosData)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro ao carregar os patios.')
    } finally {
      setLoading(false)
    }
  }

  function statusLabel(status: PatioAdmin['status']) {
    if (status === 'INATIVO') {
      return 'TRAVADO'
    }
    return status
  }

  function statusBadgeClass(status: PatioAdmin['status']) {
    if (status === 'ATIVO') return 'status-chip status-chip--active'
    if (status === 'INATIVO') return 'status-chip status-chip--blocked'
    return 'status-chip status-chip--suspended'
  }

  const filteredPatios = useMemo(() => {
    const filtered = patios.filter((patio) => {
      if (onlyConveniados && !patio.convenio) {
        return false
      }

      if (statusFilter === 'ATIVO' && patio.status !== 'ATIVO') {
        return false
      }

      if (statusFilter === 'TRAVADO' && patio.status !== 'INATIVO') {
        return false
      }

      if (!search.trim()) {
        return true
      }

      const term = search.trim().toLowerCase()
      return (
        patio.nome_patio.toLowerCase().includes(term) ||
        patio.cnpj.toLowerCase().includes(term) ||
        (patio.municipio ?? '').toLowerCase().includes(term) ||
        (patio.municipio_convenio ?? '').toLowerCase().includes(term)
      )
    })

    return [...filtered].sort((a, b) => {
      const left = String(a[sortBy] ?? '').toLowerCase()
      const right = String(b[sortBy] ?? '').toLowerCase()

      if (left < right) return sortDirection === 'asc' ? -1 : 1
      if (left > right) return sortDirection === 'asc' ? 1 : -1
      return 0
    })
  }, [patios, onlyConveniados, search, sortBy, sortDirection, statusFilter])

  function toggleSort(column: SortColumn) {
    if (sortBy === column) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')
      return
    }

    setSortBy(column)
    setSortDirection('asc')
  }

  function setField<T extends keyof PatioForm>(field: T, value: PatioForm[T]) {
    setNewPatio((prev) => ({ ...prev, [field]: value }))
  }

  function setEditField<T extends keyof PatioForm>(field: T, value: PatioForm[T]) {
    setEditForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleCreatePatio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(null)

    if (!newPatio.nome_patio.trim()) {
      setMessage('Informe o nome do patio.')
      return
    }

    if (!newPatio.id_municipio) {
      setMessage('Selecione o municipio do patio.')
      return
    }

    if (!/^[0-9]{14}$/.test(newPatio.cnpj)) {
      setMessage('Informe um CNPJ valido com 14 digitos.')
      return
    }

    if (newPatio.convenio && !newPatio.id_municipio_convenio) {
      setMessage('Selecione o municipio do convenio.')
      return
    }

    try {
      const created = await api<PatioAdmin>('/cadastros/patios', {
        method: 'POST',
        body: JSON.stringify({
          nome_patio: newPatio.nome_patio.trim(),
          id_municipio: Number(newPatio.id_municipio),
          cnpj: newPatio.cnpj,
          contato_primario: newPatio.contato_primario.trim() || undefined,
          email: newPatio.email.trim() || undefined,
          convenio: newPatio.convenio,
          id_municipio_convenio: newPatio.convenio ? Number(newPatio.id_municipio_convenio) : undefined,
          status: newPatio.status,
        }),
      })

      setPatios((current) => [created, ...current])
      setCreateModalOpen(false)
      setNewPatio(initialForm)
      setMessage('Patio cadastrado com sucesso.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro ao cadastrar patio.')
    }
  }

  function openEditModal(patio: PatioAdmin) {
    setEditPatio(patio)
    setEditForm({
      nome_patio: patio.nome_patio,
      id_municipio: String(patio.id_municipio),
      cnpj: patio.cnpj,
      contato_primario: patio.contato_primario ?? '',
      email: patio.email ?? '',
      convenio: patio.convenio,
      id_municipio_convenio: patio.id_municipio_convenio ? String(patio.id_municipio_convenio) : '',
      status: patio.status,
    })
    setMessage(null)
  }

  function closeEditModal() {
    setEditPatio(null)
    setEditForm(initialForm)
  }

  function closeCreateModal() {
    setCreateModalOpen(false)
    setNewPatio(initialForm)
  }

  async function handleUpdatePatio(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editPatio) {
      return
    }

    setMessage(null)

    if (!editForm.nome_patio.trim()) {
      setMessage('Informe o nome do patio.')
      return
    }

    if (!editForm.id_municipio) {
      setMessage('Selecione o municipio do patio.')
      return
    }

    if (!/^[0-9]{14}$/.test(editForm.cnpj)) {
      setMessage('Informe um CNPJ valido com 14 digitos.')
      return
    }

    if (editForm.convenio && !editForm.id_municipio_convenio) {
      setMessage('Selecione o municipio do convenio.')
      return
    }

    try {
      const updated = await api<PatioAdmin>(`/cadastros/patios/${editPatio.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          nome_patio: editForm.nome_patio.trim(),
          id_municipio: Number(editForm.id_municipio),
          cnpj: editForm.cnpj,
          contato_primario: editForm.contato_primario.trim() || undefined,
          email: editForm.email.trim() || undefined,
          convenio: editForm.convenio,
          id_municipio_convenio: editForm.convenio ? Number(editForm.id_municipio_convenio) : undefined,
          status: editForm.status,
        }),
      })

      setPatios((current) => current.map((patio) => (patio.id === updated.id ? updated : patio)))
      closeEditModal()
      setMessage('Patio atualizado com sucesso.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro ao atualizar patio.')
    }
  }

  async function handleBloquear(patio: PatioAdmin) {
    const confirm = window.confirm('Deseja realmente bloquear este patio? Ele deixara de aparecer na operacao principal.')
    if (!confirm) {
      return
    }

    try {
      const updated = await api<PatioAdmin>(`/cadastros/patios/${patio.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'INATIVO' }),
      })

      setPatios((current) => current.map((item) => (item.id === updated.id ? updated : item)))
      setMessage('Patio bloqueado com sucesso.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro ao bloquear patio.')
    }
  }

  async function handleRemovePatio(id: number) {
    const confirm = window.confirm('Deseja realmente remover este patio?')
    if (!confirm) {
      return
    }

    try {
      await api(`/cadastros/patios/${id}`, { method: 'DELETE' })
      setPatios((current) => current.filter((patio) => patio.id !== id))
      setMessage('Patio removido com sucesso.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro ao remover patio.')
    }
  }

  return (
    <div className="config-page">
      <section className="page-intro">
        <div>
          <p className="eyebrow">Administracao</p>
          <h2>Gerenciamento de patios</h2>
          <p>
            Esta tela permite gerenciar os patios cadastrados no Supabase. Apenas
            administradores com e-mail {DETRAN_EMAIL_DOMAIN} conseguem acessar.
          </p>
        </div>
        <div className="config-highlight">
          <span>Administrador logado</span>
          <strong>{user?.email}</strong>
        </div>
      </section>

      {message && <div className="message">{message}</div>}

      <section className="panel panel--wide">
        <div className="section-heading section-heading--spread">
          <div>
            <p className="eyebrow">Patios</p>
            <h3>Painel administrativo de patios</h3>
          </div>
          <button type="button" className="admin-button" onClick={() => setCreateModalOpen(true)}>
            + Novo Patio
          </button>
        </div>

        <div className="admin-actions">
          <div className="admin-filters">
            <input
              type="search"
              placeholder="Buscar por nome, municipio ou CNPJ"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <div className="filter-buttons">
              <button
                type="button"
                className={`admin-button ${onlyConveniados ? 'active' : ''}`}
                onClick={() => setOnlyConveniados((prev) => !prev)}
              >
                {onlyConveniados ? 'Todos os patios' : 'Somente conveniados'}
              </button>
              <button
                type="button"
                className={`admin-button ${statusFilter === 'ATIVO' ? 'active' : ''}`}
                onClick={() => setStatusFilter((prev) => (prev === 'ATIVO' ? 'ALL' : 'ATIVO'))}
              >
                Somente ativos
              </button>
              <button
                type="button"
                className={`admin-button ${statusFilter === 'TRAVADO' ? 'active' : ''}`}
                onClick={() => setStatusFilter((prev) => (prev === 'TRAVADO' ? 'ALL' : 'TRAVADO'))}
              >
                Somente travados
              </button>
            </div>
          </div>
        </div>

        <div className="table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th onClick={() => toggleSort('nome_patio')}>
                  Nome {sortBy === 'nome_patio' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}
                </th>
                <th onClick={() => toggleSort('municipio')}>
                  Municipio {sortBy === 'municipio' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}
                </th>
                <th>Contato</th>
                <th>Email</th>
                <th onClick={() => toggleSort('cnpj')}>
                  CNPJ {sortBy === 'cnpj' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}
                </th>
                <th onClick={() => toggleSort('convenio')}>
                  Convenio {sortBy === 'convenio' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}
                </th>
                <th>Municipio convenio</th>
                <th onClick={() => toggleSort('status')}>
                  Status {sortBy === 'status' ? (sortDirection === 'asc' ? '▲' : '▼') : ''}
                </th>
                <th>Acoes</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9}>Carregando patios...</td>
                </tr>
              ) : filteredPatios.length ? (
                filteredPatios.map((patio) => (
                  <tr key={patio.id}>
                    <td>{patio.nome_patio}</td>
                    <td>{patio.municipio ?? '-'}</td>
                    <td>{patio.contato_primario ?? '-'}</td>
                    <td>{patio.email ?? '-'}</td>
                    <td>{patio.cnpj}</td>
                    <td>
                      <span className={`role-badge ${patio.convenio ? 'badge-success' : 'badge-muted'}`}>
                        {patio.convenio ? 'COM CONVENIO' : 'SEM CONVENIO'}
                      </span>
                    </td>
                    <td>{patio.municipio_convenio ?? '-'}</td>
                    <td>
                      <span className={statusBadgeClass(patio.status)}>{statusLabel(patio.status)}</span>
                    </td>
                    <td>
                      <div className="settings-item__actions">
                        <button type="button" className="admin-button" onClick={() => openEditModal(patio)}>
                          Editar
                        </button>
                        <button type="button" className="admin-button" onClick={() => void handleBloquear(patio)}>
                          Bloquear
                        </button>
                        <button type="button" className="admin-button" onClick={() => void handleRemovePatio(patio.id)}>
                          Apagar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9}>Nenhum patio encontrado.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {createModalOpen && (
        <div className="modal-overlay" onClick={closeCreateModal}>
          <div className="modal-window" onClick={(event) => event.stopPropagation()}>
            <div className="section-heading">
              <p className="eyebrow">Novo Patio</p>
              <h3>Cadastro de patio</h3>
            </div>
            <form className="form-grid" onSubmit={handleCreatePatio}>
              <label className="wide">
                Nome do patio
                <input
                  value={newPatio.nome_patio}
                  onChange={(event) => setField('nome_patio', event.target.value)}
                  placeholder="Nome do patio"
                />
              </label>
              <label>
                Municipio do patio
                <select
                  value={newPatio.id_municipio}
                  onChange={(event) => setField('id_municipio', event.target.value)}
                >
                  <option value="">Selecione um municipio</option>
                  {municipios.map((municipio) => (
                    <option key={municipio.id} value={municipio.id}>
                      {municipio.nome_municipio}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                CNPJ
                <input
                  value={newPatio.cnpj}
                  onChange={(event) => setField('cnpj', event.target.value)}
                  placeholder="Somente numeros"
                />
              </label>
              <label>
                Telefone
                <input
                  value={newPatio.contato_primario}
                  onChange={(event) => setField('contato_primario', event.target.value)}
                  placeholder="(11) 99999-9999"
                />
              </label>
              <label>
                Email
                <input
                  value={newPatio.email}
                  onChange={(event) => setField('email', event.target.value)}
                  placeholder="contato@patio.sp.gov.br"
                />
              </label>
              <label>
                Convenio
                <select
                  value={newPatio.convenio ? 'sim' : 'nao'}
                  onChange={(event) => setField('convenio', event.target.value === 'sim')}
                >
                  <option value="sim">SIM</option>
                  <option value="nao">NAO</option>
                </select>
              </label>
              <label>
                Municipio do convenio
                <select
                  value={newPatio.id_municipio_convenio}
                  onChange={(event) => setField('id_municipio_convenio', event.target.value)}
                  disabled={!newPatio.convenio}
                >
                  <option value="">Selecione um municipio</option>
                  {municipios.map((municipio) => (
                    <option key={municipio.id} value={municipio.id}>
                      {municipio.nome_municipio}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Status
                <select
                  value={newPatio.status}
                  onChange={(event) => setField('status', event.target.value as PatioForm['status'])}
                >
                  <option value="ATIVO">ATIVO</option>
                  <option value="INATIVO">INATIVO</option>
                  <option value="SUSPENSO">SUSPENSO</option>
                </select>
              </label>
              <div className="maintenance-actions wide">
                <button type="submit" className="admin-button">Salvar Patio</button>
                <button type="button" className="ghost-button" onClick={closeCreateModal}>
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editPatio && (
        <div className="modal-overlay" onClick={closeEditModal}>
          <div className="modal-window" onClick={(event) => event.stopPropagation()}>
            <div className="section-heading">
              <p className="eyebrow">Editar Patio</p>
              <h3>{editPatio.nome_patio}</h3>
            </div>
            <form className="form-grid" onSubmit={handleUpdatePatio}>
              <label className="wide">
                Nome do patio
                <input
                  value={editForm.nome_patio}
                  onChange={(event) => setEditField('nome_patio', event.target.value)}
                />
              </label>
              <label>
                Municipio do patio
                <select
                  value={editForm.id_municipio}
                  onChange={(event) => setEditField('id_municipio', event.target.value)}
                >
                  <option value="">Selecione um municipio</option>
                  {municipios.map((municipio) => (
                    <option key={municipio.id} value={municipio.id}>
                      {municipio.nome_municipio}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                CNPJ
                <input
                  value={editForm.cnpj}
                  onChange={(event) => setEditField('cnpj', event.target.value)}
                />
              </label>
              <label>
                Telefone
                <input
                  value={editForm.contato_primario}
                  onChange={(event) => setEditField('contato_primario', event.target.value)}
                />
              </label>
              <label>
                Email
                <input
                  value={editForm.email}
                  onChange={(event) => setEditField('email', event.target.value)}
                />
              </label>
              <label>
                Convenio
                <select
                  value={editForm.convenio ? 'sim' : 'nao'}
                  onChange={(event) => setEditField('convenio', event.target.value === 'sim')}
                >
                  <option value="sim">SIM</option>
                  <option value="nao">NAO</option>
                </select>
              </label>
              <label>
                Municipio do convenio
                <select
                  value={editForm.id_municipio_convenio}
                  onChange={(event) => setEditField('id_municipio_convenio', event.target.value)}
                  disabled={!editForm.convenio}
                >
                  <option value="">Selecione um municipio</option>
                  {municipios.map((municipio) => (
                    <option key={municipio.id} value={municipio.id}>
                      {municipio.nome_municipio}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Status
                <select
                  value={editForm.status}
                  onChange={(event) => setEditField('status', event.target.value as PatioForm['status'])}
                >
                  <option value="ATIVO">ATIVO</option>
                  <option value="INATIVO">INATIVO</option>
                  <option value="SUSPENSO">SUSPENSO</option>
                </select>
              </label>
              <div className="maintenance-actions wide">
                <button type="submit" className="admin-button">Salvar Alterações</button>
                <button type="button" className="ghost-button" onClick={closeEditModal}>
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default ConfigPage
