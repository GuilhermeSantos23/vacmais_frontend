import { Alert, Segmented, Spin, Table, Tabs } from 'antd';
import { SearchOutlined, UserOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import {
  fetchHistoryEvents,
  fetchHistoryPatients,
  type HistoryEventRecord,
  type HistoryPatientRecord,
} from '../../services/historyService';
import {
  fetchHistoryLots,
  fetchLotApplications,
  type LotApplicationItem,
} from '../../services/lotService';
import type { VaccineLot } from '../../types/lot';

const columns = [
  { title: 'Horário', dataIndex: 'timestamp', key: 'timestamp' },
  { title: 'Ação', dataIndex: 'actionLabel', key: 'actionLabel' },
  { title: 'Detalhes', dataIndex: 'detail', key: 'detail' },
  {
    title: 'Lote',
    dataIndex: 'lotCode',
    key: 'lotCode',
    render: (value?: string) => value || '—',
  },
  { title: 'Paciente', dataIndex: 'patientName', key: 'patientName' },
  { title: 'CPF', dataIndex: 'patientCpf', key: 'patientCpf' },
];

function SearchBox({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="relative mb-4">
      <SearchOutlined className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-gray-400" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-gray-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-emerald-500"
      />
    </div>
  );
}

function matchesQuery(entry: HistoryEventRecord, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    entry.patientName.toLowerCase().includes(q) ||
    entry.patientCpf.toLowerCase().includes(q) ||
    entry.detail.toLowerCase().includes(q)
  );
}

function RegistrosTab({
  events,
  loading,
}: {
  events: HistoryEventRecord[];
  loading: boolean;
}) {
  const [query, setQuery] = useState('');
  const data = events.filter((entry) => matchesQuery(entry, query));

  return (
    <div>
      <SearchBox
        value={query}
        onChange={setQuery}
        placeholder="Buscar por paciente, CPF ou vacina"
      />
      <Table
        columns={columns}
        dataSource={data}
        rowKey="id"
        size="small"
        loading={loading}
        pagination={false}
      />
    </div>
  );
}

function AplicacoesTab({
  events,
  loading,
}: {
  events: HistoryEventRecord[];
  loading: boolean;
}) {
  const [query, setQuery] = useState('');
  const [filtro, setFiltro] = useState<'todas' | 'registradas' | 'alteradas'>('todas');

  const data = events.filter((entry) => {
    const isAplicacao =
      entry.action === 'aplicou-dose' || entry.action === 'alterou-aplicacao';
    if (!isAplicacao) return false;
    if (filtro === 'registradas' && entry.action !== 'aplicou-dose') return false;
    if (filtro === 'alteradas' && entry.action !== 'alterou-aplicacao') return false;
    return matchesQuery(entry, query);
  });

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Buscar por paciente, CPF ou vacina"
          />
        </div>
        <Segmented
          value={filtro}
          onChange={(value) => setFiltro(value as typeof filtro)}
          options={[
            { label: 'Todas', value: 'todas' },
            { label: 'Registradas', value: 'registradas' },
            { label: 'Alteradas', value: 'alteradas' },
          ]}
        />
      </div>
      <Table
        columns={columns}
        dataSource={data}
        rowKey="id"
        size="small"
        loading={loading}
        pagination={false}
      />
    </div>
  );
}

function PacientesTab({ events }: { events: HistoryEventRecord[] }) {
  const [query, setQuery] = useState('');
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [patients, setPatients] = useState<HistoryPatientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const list = await fetchHistoryPatients();
        if (active) setPatients(list);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar os pacientes da unidade.',
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const q = query.trim().toLowerCase();
  const filtered = patients.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.cpf.toLowerCase().includes(q),
  );

  const historicoPaciente = selecionado
    ? events.filter((entry) => entry.patientCpf === selecionado)
    : [];

  return (
    <div>
      <SearchBox
        value={query}
        onChange={setQuery}
        placeholder="Buscar por paciente ou CPF"
      />

      {error && <Alert type="error" message={error} showIcon className="mb-4" />}

      {loading ? (
        <div className="flex justify-center py-8">
          <Spin />
        </div>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-gray-500">Nenhum paciente encontrado.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {filtered.map((paciente) => (
            <li key={paciente.cpf}>
              <button
                type="button"
                onClick={() =>
                  setSelecionado(
                    selecionado === paciente.cpf ? null : paciente.cpf,
                  )
                }
                className="flex w-full items-center justify-between rounded-lg border border-gray-100 p-4 text-left hover:bg-gray-50"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <UserOutlined />
                  </span>
                  <div>
                    <p className="font-medium text-gray-900">{paciente.name}</p>
                    <p className="text-sm text-gray-500">
                      {paciente.lastActionLabel} · {paciente.lastTimestamp}
                    </p>
                  </div>
                </div>
                <span className="text-gray-400">
                  {selecionado === paciente.cpf ? '−' : '+'}
                </span>
              </button>

              {selecionado === paciente.cpf && (
                <div className="mt-2 ml-4 rounded-lg border border-gray-100 bg-gray-50 p-3">
                  <Table
                    columns={columns.filter(
                      (c) => c.key !== 'patientName' && c.key !== 'patientCpf',
                    )}
                    dataSource={historicoPaciente}
                    rowKey="id"
                    size="small"
                    pagination={false}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LoteTab() {
  const [query, setQuery] = useState('');
  const [lots, setLots] = useState<VaccineLot[]>([]);
  const [loadingLots, setLoadingLots] = useState(true);
  const [lotsError, setLotsError] = useState('');
  const [loteSelecionadoId, setLoteSelecionadoId] = useState<string | null>(null);
  const [lotApps, setLotApps] = useState<LotApplicationItem[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoadingLots(true);
      setLotsError('');
      try {
        const list = await fetchHistoryLots();
        if (active) setLots(list);
      } catch (err) {
        if (active) {
          setLotsError(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar os lotes.',
          );
        }
      } finally {
        if (active) setLoadingLots(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const loteEncontrado = normalizedQuery
    ? lots.find((lote) => lote.code.toLowerCase().includes(normalizedQuery))
    : undefined;

  function handleQueryChange(value: string) {
    setQuery(value);
    setLoteSelecionadoId(null);
    setLotApps([]);
  }

  async function handleSelectLot(lot: VaccineLot) {
    setLoteSelecionadoId(lot.id);
    setLoadingApps(true);
    try {
      const apps = await fetchLotApplications(lot.id);
      setLotApps(apps);
    } catch {
      setLotApps([]);
    } finally {
      setLoadingApps(false);
    }
  }

  const mostrarDetalhes =
    Boolean(loteEncontrado) && loteSelecionadoId === loteEncontrado?.id;

  return (
    <div>
      <SearchBox
        value={query}
        onChange={handleQueryChange}
        placeholder="Pesquisar lote pelo código"
      />

      {lotsError && (
        <Alert type="error" message={lotsError} showIcon className="mb-4" />
      )}

      {loadingLots ? (
        <div className="flex justify-center py-8">
          <Spin />
        </div>
      ) : (
        <>
          {!loteEncontrado && query.trim() && (
            <p className="text-sm text-gray-500">
              Nenhum lote encontrado para &quot;{query}&quot;.
            </p>
          )}

          {loteEncontrado && !mostrarDetalhes && (
            <button
              type="button"
              onClick={() => void handleSelectLot(loteEncontrado)}
              className="flex w-full flex-col gap-3 rounded-lg border border-emerald-100 bg-emerald-50 p-4 text-left transition-colors hover:bg-emerald-100 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="text-xs font-semibold tracking-wide text-emerald-700 uppercase">
                  Lote localizado
                </p>
                <p className="mt-1 text-lg font-bold text-emerald-950">
                  {loteEncontrado.code}
                </p>
                <p className="text-sm text-emerald-800">
                  {loteEncontrado.vaccineName}
                </p>
              </div>
              <div className="text-sm text-emerald-800 sm:text-right">
                <p>Fabricante: {loteEncontrado.manufacturer}</p>
                <p className="font-medium">
                  {loteEncontrado.quantity > 0
                    ? `Estoque atual: ${loteEncontrado.quantity} doses`
                    : 'Estoque atual: 0 doses (indisponível para novas aplicações)'}
                </p>
                <span className="mt-1 inline-block text-xs font-semibold text-emerald-700 underline">
                  Ver detalhes do lote
                </span>
              </div>
            </button>
          )}

          {loteEncontrado && mostrarDetalhes && (
            <div className="flex flex-col gap-4">
              <button
                type="button"
                onClick={() => setLoteSelecionadoId(null)}
                className="self-start text-sm font-medium text-emerald-700 hover:underline"
              >
                ← Voltar ao resultado
              </button>

              <div className="flex flex-col gap-3 rounded-lg bg-emerald-950 p-5 text-white sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs tracking-wide text-emerald-300 uppercase">
                    Lote
                  </p>
                  <p className="mt-1 text-xl font-bold">{loteEncontrado.code}</p>
                  <p className="mt-3 text-sm text-emerald-200">Fabricante</p>
                  <p className="text-sm font-medium">
                    {loteEncontrado.manufacturer}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-sm text-emerald-200">Vacina</p>
                  <p className="text-sm font-medium">
                    {loteEncontrado.vaccineName}
                  </p>
                  <p className="mt-2 text-sm text-emerald-200">Estoque atual</p>
                  <p className="text-sm font-medium">
                    {loteEncontrado.quantity} doses
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-gray-100 bg-white p-4">
                <h3 className="mb-2 font-semibold text-gray-900">
                  Aplicações realizadas com este lote
                </h3>
                <p className="mb-3 text-sm text-gray-500">
                  Pessoas que receberam uma dose vinculada ao lote{' '}
                  {loteEncontrado.code}.
                </p>
                {loadingApps ? (
                  <div className="flex justify-center py-4">
                    <Spin />
                  </div>
                ) : lotApps.length > 0 ? (
                  <ul className="flex flex-col divide-y divide-gray-100">
                    {lotApps.map((application) => (
                      <li
                        key={application.id}
                        className="flex flex-col gap-1 py-3 text-sm"
                      >
                        <span className="font-medium text-gray-900">
                          {application.patientName}
                        </span>
                        <span className="text-gray-500">
                          {application.applicationDate
                            ? application.applicationDate
                                .split('-')
                                .reverse()
                                .join('/')
                            : '—'}
                        </span>
                        <span className="text-gray-500">
                          {application.professionalName}
                          {application.professionalCofen
                            ? ` · COFEN ${application.professionalCofen}`
                            : ''}
                        </span>
                        <span className="text-gray-500">{application.unit}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-gray-500">
                    Nenhuma aplicação registrada para este lote.
                  </p>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function CadernetaHistoricoTab({
  events,
  loading,
}: {
  events: HistoryEventRecord[];
  loading: boolean;
}) {
  const [query, setQuery] = useState('');
  const [filtro, setFiltro] = useState<'todas' | 'cadastradas' | 'alteradas'>('todas');

  const data = events.filter((entry) => {
    const isCaderneta =
      entry.action === 'cadastrou-caderneta' ||
      entry.action === 'alterou-caderneta';
    if (!isCaderneta) return false;
    if (filtro === 'cadastradas' && entry.action !== 'cadastrou-caderneta')
      return false;
    if (filtro === 'alteradas' && entry.action !== 'alterou-caderneta')
      return false;
    return matchesQuery(entry, query);
  });

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Buscar por paciente, CPF ou vacina"
          />
        </div>
        <Segmented
          value={filtro}
          onChange={(value) => setFiltro(value as typeof filtro)}
          options={[
            { label: 'Todas', value: 'todas' },
            { label: 'Cadastradas', value: 'cadastradas' },
            { label: 'Alteradas', value: 'alteradas' },
          ]}
        />
      </div>
      <Table
        columns={columns}
        dataSource={data}
        rowKey="id"
        size="small"
        loading={loading}
        pagination={false}
      />
    </div>
  );
}

function Historico() {
  const [events, setEvents] = useState<HistoryEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const list = await fetchHistoryEvents();
        if (active) setEvents(list);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Não foi possível carregar os eventos do histórico.',
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const tabItems = [
    {
      key: 'registros',
      label: 'Registros',
      children: <RegistrosTab events={events} loading={loading} />,
    },
    {
      key: 'aplicacoes',
      label: 'Aplicações',
      children: <AplicacoesTab events={events} loading={loading} />,
    },
    {
      key: 'pacientes',
      label: 'Pacientes',
      children: <PacientesTab events={events} />,
    },
    { key: 'lote', label: 'Lote', children: <LoteTab /> },
    {
      key: 'caderneta',
      label: 'Caderneta',
      children: <CadernetaHistoricoTab events={events} loading={loading} />,
    },
  ];

  return (
    <div>
      <p className="text-sm text-gray-500">Consulta</p>
      <h1 className="text-2xl font-bold text-gray-800">Histórico</h1>
      <p className="mt-1 text-sm text-gray-500">
        Consulte registros, aplicações, pacientes, lotes e cadernetas da unidade.
      </p>

      {error && <Alert type="error" message={error} showIcon className="mt-4" />}

      <Tabs items={tabItems} className="mt-6" />
    </div>
  );
}

export default Historico;
