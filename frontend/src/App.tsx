import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'

const detranLogo = '/assets/detran-header-logo.svg'
const portalBanner = '/assets/detran-banner.png'

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000')
  .replace(/\/$/, '')

type Municipio = {
  id: number
  nome_municipio: string
  uf: string
}

type Ocorrencia = {
  id: number
  numero_ocorrencia: string
  status: string
  id_municipio_ocorrencia: number
  origem?: 'COPOM' | 'MANUAL' | 'INTEGRACAO'
  data_hora_ocorrencia?: string
  latitude?: number | null
  longitude?: number | null
  descricao?: string | null
  enderecos?: {
    id: number
    logradouro: string
    numero?: string | null
    bairro?: string | null
    complemento?: string | null
    cep?: string | null
  } | null
}

type Elegivel = {
  idPatio: number
  nomePatio: string
  municipio?: string
  criterio: 'CONVENIO' | 'ACT' | 'RAIO'
  motivoElegibilidade: string
  distanciaKm: number | null
  stats?: {
    totalAcionamentos: number
    ultimoAcionamento: string | null
  }
}

type SelecaoResponse = {
  criterioAplicado: 'CONVENIO' | 'ACT' | 'RAIO'
  total: number
  elegiveis: Elegivel[]
}

type Tentativa = {
  id: number
  ordem_tentativa: number
  criterio_aplicado: string
  situacao: string
  distancia_km: number | null
  data_hora_envio: string
  patios?: {
    nome_patio: string
  }
  ocorrencia?: Ocorrencia
}

type FormState = {
  numeroOcorrencia: string
  idMunicipioOcorrencia: string
  origem: 'COPOM' | 'MANUAL' | 'INTEGRACAO'
  dataHoraOcorrencia: string
  logradouro: string
  numero: string
  bairro: string
  complemento: string
  cep: string
  latitude: string
  longitude: string
  descricao: string
}

type GeocodeResult = {
  latitude: number
  longitude: number
  displayName: string
}

type GeocodeBulkResponse = {
  totalSelecionados: number
  atualizados: number
  ignorados: number
  falhas: Array<{
    id: number
    logradouro: string | null
    municipio: string | null
    motivo: string
  }>
}

const initialForm: FormState = {
  numeroOcorrencia: `COPOM-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,
  idMunicipioOcorrencia: '',
  origem: 'COPOM',
  dataHoraOcorrencia: new Date().toISOString().slice(0, 16),
  logradouro: '',
  numero: '',
  bairro: '',
  complemento: '',
  cep: '',
  latitude: '',
  longitude: '',
  descricao: '',
}

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}/api/v1${path}`, {
    headers: {
      'Content-Type': 'application/json',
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

function App() {
  const [municipios, setMunicipios] = useState<Municipio[]>([])
  const [ocorrencias, setOcorrencias] = useState<Ocorrencia[]>([])
  const [ocorrenciaAtual, setOcorrenciaAtual] = useState<Ocorrencia | null>(null)
  const [selecao, setSelecao] = useState<SelecaoResponse | null>(null)
  const [historico, setHistorico] = useState<Tentativa[]>([])
  const [form, setForm] = useState<FormState>(initialForm)
  const [raioKm, setRaioKm] = useState(25)
  const [loading, setLoading] = useState(false)
  const [geocoding, setGeocoding] = useState(false)
  const [bulkGeocoding, setBulkGeocoding] = useState(false)
  const [bulkGeocodingResult, setBulkGeocodingResult] =
    useState<GeocodeBulkResponse | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [lastGeocodedKey, setLastGeocodedKey] = useState('')

  useEffect(() => {
    void loadInitialData()
  }, [])

  const totalPendentes = useMemo(
    () => historico.filter((item) => item.situacao === 'PENDENTE').length,
    [historico],
  )

  async function loadInitialData() {
    setLoading(true)
    setMessage(null)
    try {
      const [municipiosData, ocorrenciasData] = await Promise.all([
        api<Municipio[]>('/cadastros/municipios'),
        api<Ocorrencia[]>('/ocorrencias'),
      ])
      setMunicipios(municipiosData)
      setOcorrencias(ocorrenciasData)
      if (!form.idMunicipioOcorrencia && municipiosData[0]) {
        setForm((current) => ({
          ...current,
          idMunicipioOcorrencia: String(municipiosData[0].id),
        }))
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro ao carregar dados.')
    } finally {
      setLoading(false)
    }
  }

  async function saveOcorrencia(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setMessage(null)
    try {
      const geocoded = form.logradouro
        ? await geocodeEndereco(true, { silent: true })
        : null

      const latitude = geocoded?.latitude ?? (form.latitude ? Number(form.latitude) : undefined)
      const longitude =
        geocoded?.longitude ?? (form.longitude ? Number(form.longitude) : undefined)

      const payload = {
        numeroOcorrencia: form.numeroOcorrencia,
        origem: form.origem,
        dataHoraOcorrencia: new Date(form.dataHoraOcorrencia).toISOString(),
        idMunicipioOcorrencia: Number(form.idMunicipioOcorrencia),
        latitude,
        longitude,
        endereco: form.logradouro
          ? {
              logradouro: form.logradouro,
              numero: form.numero || undefined,
              bairro: form.bairro || undefined,
              complemento: form.complemento || undefined,
              cep: form.cep || undefined,
            }
          : undefined,
        descricao: form.descricao || undefined,
      }

      const saved = await api<Ocorrencia>(
        ocorrenciaAtual ? `/ocorrencias/${ocorrenciaAtual.id}` : '/ocorrencias',
        {
          method: ocorrenciaAtual ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        },
      )

      setOcorrenciaAtual(saved)
      setOcorrencias((current) => {
        if (ocorrenciaAtual) {
          return current.map((item) => (item.id === saved.id ? saved : item))
        }
        return [saved, ...current]
      })
      setSelecao(null)
      if (!ocorrenciaAtual) {
        setHistorico([])
      }
      setMessage(
        ocorrenciaAtual
          ? 'Ocorrencia atualizada. Execute nova selecao se os dados territoriais mudaram.'
          : 'Ocorrencia criada. Execute a selecao de patios.',
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro ao salvar ocorrencia.')
    } finally {
      setLoading(false)
    }
  }

  function newOcorrencia() {
    setOcorrenciaAtual(null)
    setForm({
      ...initialForm,
      numeroOcorrencia: `COPOM-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`,
      idMunicipioOcorrencia: municipios[0] ? String(municipios[0].id) : '',
      dataHoraOcorrencia: new Date().toISOString().slice(0, 16),
    })
    setSelecao(null)
    setHistorico([])
    setLastGeocodedKey('')
    setMessage('Formulario pronto para nova ocorrencia.')
  }

  function buildGeocodeKey(currentForm = form) {
    const municipio = municipios.find(
      (item) => String(item.id) === currentForm.idMunicipioOcorrencia,
    )

    if (!municipio) return ''

    return [
      currentForm.logradouro,
      currentForm.numero,
      currentForm.bairro,
      municipio.nome_municipio,
      municipio.uf,
      currentForm.cep,
    ].join('|')
  }

  function updateAddressField(field: keyof FormState, value: string) {
    setForm((current) => ({
      ...current,
      [field]: value,
      latitude: '',
      longitude: '',
    }))
    setLastGeocodedKey('')
  }

  async function geocodeEndereco(
    force = false,
    options?: { silent?: boolean },
  ): Promise<GeocodeResult | null> {
    const municipio = municipios.find(
      (item) => String(item.id) === form.idMunicipioOcorrencia,
    )

    if (!form.logradouro || !municipio) {
      return null
    }

    const key = buildGeocodeKey()

    if (!force && key === lastGeocodedKey && form.latitude && form.longitude) {
      return {
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        displayName: 'Coordenadas ja atualizadas.',
      }
    }

    setGeocoding(true)
    if (!options?.silent) setMessage(null)
    try {
      const params = new URLSearchParams({
        logradouro: form.logradouro,
        municipio: municipio.nome_municipio,
        uf: municipio.uf,
      })

      if (form.numero) params.set('numero', form.numero)
      if (form.bairro) params.set('bairro', form.bairro)
      if (form.cep) params.set('cep', form.cep)

      const result = await api<GeocodeResult>(`/geocoding/endereco?${params.toString()}`)

      setForm((current) => ({
        ...current,
        latitude: String(result.latitude),
        longitude: String(result.longitude),
      }))
      setLastGeocodedKey(key)
      if (!options?.silent) {
        setMessage(`Coordenadas localizadas: ${result.displayName}`)
      }
      return result
    } catch (error) {
      if (!options?.silent) {
        setMessage(
          error instanceof Error
            ? error.message
            : 'Nao foi possivel localizar o endereco.',
        )
      }
      throw error
    } finally {
      setGeocoding(false)
    }
  }

  async function selecionarPatios(target = ocorrenciaAtual) {
    if (!target) {
      setMessage('Crie ou selecione uma ocorrencia antes de selecionar patios.')
      return
    }

    setLoading(true)
    setMessage(null)
    try {
      const safeRaioKm = Number.isFinite(raioKm) && raioKm >= 1 ? raioKm : 25
      const data = await api<SelecaoResponse>(
        `/ocorrencias/${target.id}/patios-elegiveis?raioKm=${safeRaioKm}&periodoEquidadeDias=30`,
      )
      setSelecao(data)
      setMessage(`${data.total} patio(s) elegivel(is) encontrados.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro ao selecionar patios.')
    } finally {
      setLoading(false)
    }
  }

  async function criarTentativa(patio: Elegivel) {
    if (!ocorrenciaAtual) return
    setLoading(true)
    setMessage(null)
    try {
      await api<Tentativa>(`/ocorrencias/${ocorrenciaAtual.id}/tentativas`, {
        method: 'POST',
        body: JSON.stringify({
          idPatio: patio.idPatio,
          criterioAplicado: patio.criterio,
          distanciaKm: patio.distanciaKm ?? undefined,
        }),
      })
      await loadHistorico(ocorrenciaAtual.id)
      setMessage('Tentativa registrada.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro ao criar tentativa.')
    } finally {
      setLoading(false)
    }
  }

  async function responderTentativa(tentativa: Tentativa, situacao: string) {
    setLoading(true)
    setMessage(null)
    try {
      const resposta = await api<Tentativa>(`/tentativas/${tentativa.id}/resposta`, {
        method: 'POST',
        body: JSON.stringify({
          situacao,
          respostaObservacao: 'Resposta registrada pela interface operacional.',
        }),
      })
      if (ocorrenciaAtual) {
        await loadHistorico(ocorrenciaAtual.id)
        if (resposta.ocorrencia) {
          setOcorrenciaAtual((current) =>
            current && current.id === resposta.ocorrencia?.id
              ? { ...current, ...resposta.ocorrencia }
              : current,
          )
          setOcorrencias((current) =>
            current.map((item) =>
              item.id === resposta.ocorrencia?.id
                ? { ...item, ...resposta.ocorrencia }
                : item,
            ),
          )
        }
      }
      setMessage(
        situacao === 'ACEITO'
          ? 'Tentativa aceita e ocorrencia encerrada.'
          : `Tentativa marcada como ${situacao}.`,
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Erro ao responder tentativa.')
    } finally {
      setLoading(false)
    }
  }

  async function loadHistorico(ocorrenciaId: number) {
    const data = await api<Tentativa[]>(
      `/ocorrencias/${ocorrenciaId}/historico-acionamentos`,
    )
    setHistorico(data)
  }

  async function atualizarCoordenadasEnderecos() {
    const confirmed = window.confirm(
      'Atualizar latitude e longitude de todos os enderecos cadastrados? A rotina usa API gratuita e pode demorar alguns minutos.',
    )

    if (!confirmed) return

    setBulkGeocoding(true)
    setMessage(null)
    setBulkGeocodingResult(null)
    try {
      const result = await api<GeocodeBulkResponse>('/cadastros/enderecos/geocodificar', {
        method: 'POST',
        body: JSON.stringify({
          onlyMissing: false,
          delayMs: 1100,
        }),
      })

      setBulkGeocodingResult(result)
      setMessage(
        `Coordenadas atualizadas: ${result.atualizados} de ${result.totalSelecionados} endereco(s). Falhas: ${result.falhas.length}.`,
      )
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : 'Erro ao atualizar coordenadas dos enderecos.',
      )
    } finally {
      setBulkGeocoding(false)
    }
  }

  async function selectOcorrencia(ocorrencia: Ocorrencia) {
    setLoading(true)
    const detalhe = await api<Ocorrencia>(`/ocorrencias/${ocorrencia.id}`)
    setOcorrenciaAtual(detalhe)
    setForm({
      numeroOcorrencia: detalhe.numero_ocorrencia,
      idMunicipioOcorrencia: String(detalhe.id_municipio_ocorrencia),
      origem: detalhe.origem ?? 'COPOM',
      dataHoraOcorrencia: detalhe.data_hora_ocorrencia
        ? new Date(detalhe.data_hora_ocorrencia).toISOString().slice(0, 16)
        : new Date().toISOString().slice(0, 16),
      logradouro: detalhe.enderecos?.logradouro ?? '',
      numero: detalhe.enderecos?.numero ?? '',
      bairro: detalhe.enderecos?.bairro ?? '',
      complemento: detalhe.enderecos?.complemento ?? '',
      cep: detalhe.enderecos?.cep ?? '',
      latitude: detalhe.latitude == null ? '' : String(detalhe.latitude),
      longitude: detalhe.longitude == null ? '' : String(detalhe.longitude),
      descricao: detalhe.descricao ?? '',
    })
    setSelecao(null)
    setMessage(null)
    await loadHistorico(ocorrencia.id)
    setLastGeocodedKey('')
    setLoading(false)
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="skip-link" href="#conteudo">
          Pular para o conteudo
        </a>
        <div className="gov-strip">
          <span>Governo do Estado de Sao Paulo</span>
          <nav aria-label="Acesso rapido">
            <a href="#ocorrencia">Ocorrencia</a>
            <a href="#elegiveis">Patios elegiveis</a>
            <a href="#auditoria">Auditoria</a>
          </nav>
        </div>
        <div className="brandbar">
          <img src={detranLogo} alt="Detran-SP" className="brand-logo" />
          <div className="brand-actions" aria-label="Contexto operacional">
            <span>Acionamento de patios</span>
            <strong>{loading ? 'Processando' : 'Ambiente operacional'}</strong>
          </div>
        </div>
      </header>

      <section className="banner" aria-label="Operacao de recolha">
        <img src={portalBanner} alt="" className="banner-image" />
        <div className="banner-content">
          <p className="eyebrow">COPOM integrado</p>
          <h1>Gerenciamento de acionamentos de patios</h1>
          <p>
            Selecao por convenio, ACT ou raio com historico completo da decisao.
          </p>
        </div>
      </section>

      <section className="status-band" aria-label="Resumo operacional">
        <div>
          <span>Ocorrencias carregadas</span>
          <strong>{ocorrencias.length}</strong>
        </div>
        <div>
          <span>Tentativas pendentes</span>
          <strong>{totalPendentes}</strong>
        </div>
        <div>
          <span>Criterio atual</span>
          <strong>{selecao?.criterioAplicado ?? '-'}</strong>
        </div>
        <div>
          <span>API</span>
          <strong>{apiBaseUrl.replace(/^https?:\/\//, '')}</strong>
        </div>
      </section>

      {message && <div className="message">{message}</div>}

      <div id="conteudo" className="workspace">
        <section className="panel occurrence-panel" id="ocorrencia">
          <div className="section-heading">
            <p className="eyebrow">Nova ocorrencia</p>
            <h2>Dados para selecao</h2>
          </div>

          <form className="occurrence-form" onSubmit={saveOcorrencia}>
            <label>
              Numero da ocorrencia
              <input
                value={form.numeroOcorrencia}
                onChange={(event) =>
                  setForm({ ...form, numeroOcorrencia: event.target.value })
                }
              />
            </label>
            <label>
              Municipio
              <select
                value={form.idMunicipioOcorrencia}
                onChange={(event) =>
                  setForm({ ...form, idMunicipioOcorrencia: event.target.value })
                }
              >
                {municipios.map((municipio) => (
                  <option value={municipio.id} key={municipio.id}>
                    {municipio.nome_municipio} - {municipio.uf}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Origem
              <select
                value={form.origem}
                onChange={(event) =>
                  setForm({
                    ...form,
                    origem: event.target.value as FormState['origem'],
                  })
                }
              >
                <option>COPOM</option>
                <option>MANUAL</option>
                <option>INTEGRACAO</option>
              </select>
            </label>
            <label>
              Data e hora
              <input
                type="datetime-local"
                value={form.dataHoraOcorrencia}
                onChange={(event) =>
                  setForm({ ...form, dataHoraOcorrencia: event.target.value })
                }
              />
            </label>
            <label>
              Raio maximo
              <input
                type="number"
                min="1"
                max="300"
                value={raioKm}
                onChange={(event) =>
                  setRaioKm(
                    event.target.value === '' ? 25 : Number(event.target.value),
                  )
                }
              />
            </label>
            <label className="wide">
              Logradouro
              <input
                value={form.logradouro}
                onBlur={() => void geocodeEndereco(false)}
                onChange={(event) =>
                  updateAddressField('logradouro', event.target.value)
                }
                placeholder="Ex.: Av. do Estado"
              />
            </label>
            <label>
              Numero
              <input
                value={form.numero}
                onBlur={() => void geocodeEndereco(false)}
                onChange={(event) =>
                  updateAddressField('numero', event.target.value)
                }
                placeholder="Ex.: 900"
              />
            </label>
            <label>
              Bairro
              <input
                value={form.bairro}
                onBlur={() => void geocodeEndereco(false)}
                onChange={(event) =>
                  updateAddressField('bairro', event.target.value)
                }
                placeholder="Ex.: Bom Retiro"
              />
            </label>
            <label>
              CEP
              <input
                value={form.cep}
                onBlur={() => void geocodeEndereco(false)}
                onChange={(event) => updateAddressField('cep', event.target.value)}
                placeholder="Somente numeros"
              />
            </label>
            <label>
              Complemento
              <input
                value={form.complemento}
                onChange={(event) =>
                  setForm({ ...form, complemento: event.target.value })
                }
              />
            </label>
            <label>
              Latitude
              <input
                value={form.latitude}
                onChange={(event) =>
                  setForm({ ...form, latitude: event.target.value })
                }
              />
            </label>
            <label>
              Longitude
              <input
                value={form.longitude}
                onChange={(event) =>
                  setForm({ ...form, longitude: event.target.value })
                }
              />
            </label>
            <button
              type="button"
              className="secondary-button"
              disabled={geocoding || loading || !form.logradouro}
              onClick={() => void geocodeEndereco(true)}
            >
              {geocoding ? 'Buscando coordenadas' : 'Buscar coordenadas'}
            </button>
            <label className="wide">
              Descricao
              <input
                value={form.descricao}
                onChange={(event) =>
                  setForm({ ...form, descricao: event.target.value })
                }
              />
            </label>
            <button type="submit" disabled={loading}>
              {ocorrenciaAtual ? 'Salvar alteracoes' : 'Criar ocorrencia'}
            </button>
            {ocorrenciaAtual && (
              <button
                type="button"
                className="secondary-button"
                disabled={loading}
                onClick={newOcorrencia}
              >
                Nova ocorrencia
              </button>
            )}
          </form>

          <div className="decision-line">
            <div>
              <span>Ocorrencia ativa</span>
              <strong>{ocorrenciaAtual?.numero_ocorrencia ?? '-'}</strong>
            </div>
            <p>
              A selecao executa a regra Convênio, depois ACT e por ultimo raio.
              A equidade e aplicada apenas sobre o conjunto final.
            </p>
            <button type="button" onClick={() => selecionarPatios()} disabled={loading}>
              Selecionar patios
            </button>
          </div>
        </section>

        <section className="panel attempts-panel">
          <div className="section-heading">
            <p className="eyebrow">Ocorrencias</p>
            <h2>Recentes</h2>
          </div>

          <div className="timeline">
            {ocorrencias.map((ocorrencia) => (
              <button
                className="list-button"
                type="button"
                key={ocorrencia.id}
                onClick={() => void selectOcorrencia(ocorrencia)}
              >
                <span>{ocorrencia.numero_ocorrencia}</span>
                <strong>{ocorrencia.status}</strong>
              </button>
            ))}
            {!ocorrencias.length && <p>Nenhuma ocorrencia encontrada.</p>}
          </div>
        </section>

        <section className="panel eligible-panel" id="elegiveis">
          <div className="section-heading">
            <p className="eyebrow">Equidade</p>
            <h2>Patios elegiveis</h2>
          </div>

          <div className="patio-list">
            {selecao?.elegiveis.map((patio, index) => (
              <article className="patio-item" key={patio.idPatio}>
                <div className="rank">{index + 1}</div>
                <div>
                  <h3>{patio.nomePatio}</h3>
                  <p>
                    {patio.municipio ?? 'Municipio nao informado'} ·{' '}
                    {patio.criterio}
                  </p>
                </div>
                <div className="metric">
                  <span>Acionamentos</span>
                  <strong>{patio.stats?.totalAcionamentos ?? 0}</strong>
                </div>
                <div className="metric">
                  <span>Ultimo</span>
                  <strong>
                    {patio.stats?.ultimoAcionamento
                      ? new Date(patio.stats.ultimoAcionamento).toLocaleDateString()
                      : 'Sem historico'}
                  </strong>
                </div>
                <div className="metric">
                  <span>Distancia</span>
                  <strong>
                    {patio.distanciaKm == null
                      ? 'N/D'
                      : `${patio.distanciaKm.toFixed(1)} km`}
                  </strong>
                </div>
                <button type="button" onClick={() => void criarTentativa(patio)}>
                  Acionar
                </button>
              </article>
            ))}
            {selecao && !selecao.elegiveis.length && (
              <p>Nenhum patio elegivel encontrado para a ocorrencia.</p>
            )}
          </div>
        </section>

        <section className="panel attempts-panel">
          <div className="section-heading">
            <p className="eyebrow">Fluxo</p>
            <h2>Tentativas</h2>
          </div>

          <div className="timeline">
            {historico.map((tentativa) => (
              <article className="attempt" key={tentativa.id}>
                <span className="attempt-order">{tentativa.ordem_tentativa}</span>
                <div>
                  <h3>{tentativa.patios?.nome_patio ?? `Patio ${tentativa.id}`}</h3>
                  <p>
                    {new Date(tentativa.data_hora_envio).toLocaleTimeString()} ·{' '}
                    {tentativa.criterio_aplicado}
                  </p>
                </div>
                <strong>{tentativa.situacao}</strong>
                {tentativa.situacao === 'PENDENTE' && (
                  <div className="attempt-actions">
                    <button
                      type="button"
                      onClick={() => void responderTentativa(tentativa, 'ACEITO')}
                    >
                      Aceito
                    </button>
                    <button
                      type="button"
                      onClick={() => void responderTentativa(tentativa, 'RECUSADO')}
                    >
                      Recusado
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void responderTentativa(tentativa, 'NAO_ATENDIDO')
                      }
                    >
                      Nao atendido
                    </button>
                  </div>
                )}
              </article>
            ))}
            {!historico.length && <p>Nenhuma tentativa registrada.</p>}
          </div>
        </section>

        <section className="panel audit-panel" id="auditoria">
          <div className="section-heading">
            <p className="eyebrow">Rastreabilidade</p>
            <h2>Conferencia da decisao</h2>
          </div>
          <dl className="audit-grid">
            <div>
              <dt>Regra</dt>
              <dd>Convenio vence ACT e raio</dd>
            </div>
            <div>
              <dt>Periodo de equidade</dt>
              <dd>30 dias</dd>
            </div>
            <div>
              <dt>Desempate final</dt>
              <dd>Menor id do patio</dd>
            </div>
            <div>
              <dt>Fonte</dt>
              <dd>Backend TypeScript</dd>
            </div>
          </dl>
          <div className="maintenance-actions">
            <div>
              <h3>Coordenadas dos enderecos</h3>
              <p>
                Atualiza latitude e longitude da tabela de enderecos usando a
                API configurada no backend.
              </p>
              {bulkGeocodingResult && (
                <p>
                  Processados: {bulkGeocodingResult.totalSelecionados} ·
                  Atualizados: {bulkGeocodingResult.atualizados} · Falhas:{' '}
                  {bulkGeocodingResult.falhas.length}
                </p>
              )}
            </div>
            <button
              type="button"
              className="secondary-button"
              disabled={bulkGeocoding || loading}
              onClick={() => void atualizarCoordenadasEnderecos()}
            >
              {bulkGeocoding ? 'Atualizando coordenadas' : 'Atualizar coordenadas'}
            </button>
          </div>
        </section>
      </div>
    </main>
  )
}

export default App
