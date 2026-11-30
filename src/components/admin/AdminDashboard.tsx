'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { DragEvent, FormEvent, useMemo, useState } from 'react';
import { WORKSHOP_INFO } from '@/lib/catalog';
import { AdminRepairRecord } from '@/lib/repairs-service';
import { REPAIR_STAGES, RepairStage, STAGE_LABELS } from '@/lib/schemas';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { extractLast4Digits, formatCOP, toWhatsAppDigits } from '@/lib/timezone';

interface AdminDashboardProps {
  initialRepairs: AdminRepairRecord[];
  userEmail: string;
  initialLoadError?: string | null;
}

type ViewMode = 'kanban' | 'agenda';

function buildWhatsAppUrl(repair: AdminRepairRecord): string {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://tallermotornorte.co';
  const waNumber = toWhatsAppDigits(repair.cliente.celular);
  const last4 = extractLast4Digits(repair.cliente.celular);
  const trackingUrl = `${origin}/seguir-mi-carro?placa=${encodeURIComponent(repair.vehiculo.placaCompact)}&digitos=${encodeURIComponent(last4)}`;
  const plate = repair.vehiculo.placaDisplay;
  const model = repair.vehiculo.marcaModelo;
  const name = repair.cliente.nombre;

  let text = '';
  switch (repair.estado) {
    case 'cita_pedida':
      text = `¡Hola ${name}! Te confirmamos tu cita en Taller Motor Norte (Barrio Colombia, Medellín) para tu ${model} (placa ${plate}) el ${repair.fechaCitaLabel} a las ${repair.franjaHoraria}. Servicio: ${repair.servicio}. Puedes seguir tu carro aquí: ${trackingUrl}`;
      break;
    case 'en_diagnostico':
      text = `¡Hola ${name}! Tu ${model} (placa ${plate}) ya entró a diagnóstico en Taller Motor Norte. Apenas terminemos la revisión te avisamos con la nota del mecánico y la cotización.`;
      break;
    case 'cotizacion_lista': {
      const montoTexto =
        repair.cotizacionMontoCop !== null
          ? formatCOP(repair.cotizacionMontoCop)
          : 'valor por confirmar en detalle';
      text = `¡Hola ${name}! Ya está lista la cotización de tu ${model} (placa ${plate}) por ${montoTexto}. Revisa la nota del mecánico y apruébala en un clic aquí: ${trackingUrl}`;
      break;
    }
    case 'en_reparacion':
      text = `¡Hola ${name}! Tu ${model} (placa ${plate}) ya está en reparación en Taller Motor Norte. Te avisaremos apenas quede listo para entrega.`;
      break;
    case 'listo_para_recoger':
      text = `¡Hola ${name}! Buenas noticias: tu ${model} (placa ${plate}) ya está listo para recoger en Taller Motor Norte (${WORKSHOP_INFO.address}). Horario hoy: ${WORKSHOP_INFO.compactHours}.`;
      break;
    case 'entregado':
      text = `¡Hola ${name}! Gracias por confiar tu ${model} (placa ${plate}) a Taller Motor Norte en Barrio Colombia, Medellín. ¡Te esperamos pronto!`;
      break;
  }

  return `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`;
}

export function AdminDashboard({
  initialRepairs,
  userEmail,
  initialLoadError = null,
}: AdminDashboardProps) {
  const router = useRouter();
  const [repairs, setRepairs] = useState<AdminRepairRecord[]>(initialRepairs);
  const [viewMode, setViewMode] = useState<ViewMode>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<RepairStage | 'todas'>('todas');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(initialLoadError);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  // Modal / Panel de edición
  const [editingRepair, setEditingRepair] = useState<AdminRepairRecord | null>(null);
  const [editEstado, setEditEstado] = useState<RepairStage>('cita_pedida');
  const [editNota, setEditNota] = useState('');
  const [editMonto, setEditMonto] = useState('');
  const [editDetalle, setEditDetalle] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Subpanel de traspaso auditado de titularidad
  const [showTransferForm, setShowTransferForm] = useState(false);
  const [transferNombre, setTransferNombre] = useState('');
  const [transferCelular, setTransferCelular] = useState('');
  const [transferMotivo, setTransferMotivo] = useState('');
  const [isTransferring, setIsTransferring] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [transferSuccess, setTransferSuccess] = useState<string | null>(null);

  const filteredRepairs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return repairs.filter((r) => {
      if (stageFilter !== 'todas' && r.estado !== stageFilter) return false;
      if (!q) return true;
      return (
        r.vehiculo.placaCompact.toLowerCase().includes(q.replace(/\s+/g, '')) ||
        r.vehiculo.placaDisplay.toLowerCase().includes(q) ||
        r.vehiculo.marcaModelo.toLowerCase().includes(q) ||
        r.cliente.nombre.toLowerCase().includes(q) ||
        r.cliente.celular.toLowerCase().includes(q) ||
        r.servicio.toLowerCase().includes(q)
      );
    });
  }, [repairs, searchQuery, stageFilter]);

  const agendaRepairs = useMemo(() => {
    return [...filteredRepairs].sort((a, b) => {
      const dateCmp = a.fechaCita.localeCompare(b.fechaCita);
      if (dateCmp !== 0) return dateCmp;
      return a.franjaHoraria.localeCompare(b.franjaHoraria);
    });
  }, [filteredRepairs]);

  async function refreshRepairs() {
    setIsRefreshing(true);
    setGlobalError(null);
    try {
      const res = await fetch('/api/admin/reparaciones', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          router.push('/admin/login');
          return;
        }
        setGlobalError(data.error ?? 'Error al actualizar la lista.');
        return;
      }
      setRepairs(data.repairs ?? []);
    } catch {
      setGlobalError('Error de conexión al recargar las reparaciones.');
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleSignOut() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.push('/admin/login');
    router.refresh();
  }

  async function handleStageChange(repairId: string, nextStage: RepairStage) {
    const previous = repairs;
    setGlobalError(null);

    setRepairs((curr) =>
      curr.map((item) => (item.id === repairId ? { ...item, estado: nextStage } : item))
    );

    try {
      const res = await fetch(`/api/admin/reparaciones/${repairId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado: nextStage }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRepairs(previous);
        setGlobalError(data.error ?? 'No se pudo cambiar la etapa.');
        return;
      }

      setRepairs((curr) =>
        curr.map((item) => (item.id === repairId ? data.repair : item))
      );
    } catch {
      setRepairs(previous);
      setGlobalError('Error de conexión al mover el vehículo de etapa.');
    }
  }

  function openEditModal(repair: AdminRepairRecord) {
    setEditingRepair(repair);
    setEditEstado(repair.estado);
    setEditNota(repair.notaMecanico ?? '');
    setEditMonto(
      repair.cotizacionMontoCop !== null ? String(repair.cotizacionMontoCop) : ''
    );
    setEditDetalle(repair.cotizacionDetalle ?? '');
    setEditError(null);
    setShowTransferForm(false);
    setTransferNombre('');
    setTransferCelular('');
    setTransferMotivo('');
    setTransferError(null);
    setTransferSuccess(null);
  }

  async function handleTransferSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editingRepair) return;

    setTransferError(null);
    setTransferSuccess(null);
    setIsTransferring(true);

    try {
      const res = await fetch('/api/admin/vehiculos/traspaso', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placa: editingRepair.vehiculo.placaCompact,
          nuevoNombre: transferNombre,
          nuevoCelular: transferCelular,
          motivo: transferMotivo,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTransferError(data.error ?? 'No pudimos completar el traspaso.');
        return;
      }

      setTransferSuccess(
        `Titularidad transferida a ${data.transfer.nuevoTitular.nombre} (${data.transfer.nuevoTitular.celular}).`
      );
      setShowTransferForm(false);
      await refreshRepairs();
    } catch {
      setTransferError('Error de conexión al realizar el traspaso.');
    } finally {
      setIsTransferring(false);
    }
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingRepair) return;

    setEditError(null);
    const trimmedMonto = editMonto.trim();
    const parsedMonto = trimmedMonto === '' ? null : Number(trimmedMonto);

    if (
      parsedMonto !== null &&
      (!Number.isInteger(parsedMonto) || parsedMonto < 0)
    ) {
      setEditError('El monto de cotización debe ser un número entero positivo en COP.');
      return;
    }

    setIsSavingEdit(true);
    try {
      const res = await fetch(`/api/admin/reparaciones/${editingRepair.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          estado: editEstado,
          nota_mecanico: editNota.trim() || null,
          cotizacion_monto_cop: parsedMonto,
          cotizacion_detalle: editDetalle.trim() || null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setEditError(data.error ?? 'No se pudieron guardar los cambios.');
        return;
      }

      setRepairs((curr) =>
        curr.map((item) => (item.id === editingRepair.id ? data.repair : item))
      );
      setEditingRepair(null);
    } catch {
      setEditError('Sin conexión con el servidor al guardar.');
    } finally {
      setIsSavingEdit(false);
    }
  }

  function onDragStart(e: DragEvent, repairId: string) {
    setDraggingId(repairId);
    e.dataTransfer.setData('text/plain', repairId);
    e.dataTransfer.effectAllowed = 'move';
  }

  function onDropColumn(e: DragEvent, targetStage: RepairStage) {
    e.preventDefault();
    const repairId = e.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    if (!repairId) return;

    const current = repairs.find((r) => r.id === repairId);
    if (current && current.estado !== targetStage) {
      void handleStageChange(repairId, targetStage);
    }
  }

  return (
    <div className="min-h-screen bg-light-surface flex flex-col">
      {/* Barra superior del panel */}
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-[1440px] mx-auto px-gutter-md md:px-gutter-lg h-16 flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="w-9 h-9 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                build
              </span>
            </span>
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-light-on-surface leading-none">
                Panel Interno · {WORKSHOP_INFO.name}
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant leading-none mt-1">
                {userEmail}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => void refreshRepairs()}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                refresh
              </span>
              <span className="hidden sm:inline">
                {isRefreshing ? 'Actualizando...' : 'Actualizar'}
              </span>
            </button>

            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
            >
              <span>Ver web</span>
            </Link>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-light-secondary text-light-on-secondary font-label text-label-md hover:opacity-90"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                logout
              </span>
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-gutter-md md:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-md">
        {/* Controles: Vistas + Buscador */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <div
              className="inline-flex rounded border border-light-outline-variant bg-light-surface p-1"
              role="tablist"
              aria-label="Vista del taller"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'kanban'}
                onClick={() => setViewMode('kanban')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-label text-label-md transition-colors duration-state-change ${
                  viewMode === 'kanban'
                    ? 'bg-primary text-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  view_kanban
                </span>
                <span>Tablero Kanban</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'agenda'}
                onClick={() => setViewMode('agenda')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-label text-label-md transition-colors duration-state-change ${
                  viewMode === 'agenda'
                    ? 'bg-primary text-on-primary'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  calendar_today
                </span>
                <span>Agenda</span>
              </button>
            </div>

            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums px-2">
              {filteredRepairs.length}{' '}
              {filteredRepairs.length === 1 ? 'vehículo' : 'vehículos'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
            <div className="relative flex items-center">
              <span
                className="material-symbols-outlined absolute left-3 text-title-md text-light-outline"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar placa, cliente o servicio..."
                className="w-full sm:w-64 rounded border border-light-outline-variant bg-light-surface pl-9 pr-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
              />
            </div>

            {viewMode === 'agenda' && (
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as RepairStage | 'todas')}
                aria-label="Filtrar por etapa"
                className="rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-label text-label-md text-light-on-surface focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
              >
                <option value="todas">Todas las etapas</option>
                {REPAIR_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {STAGE_LABELS[stage].adminLabel}
                  </option>
                ))}
              </select>
            )}
          </div>
        </section>

        {globalError && (
          <div
            role="alert"
            className="rounded bg-error-container text-on-error-container border border-error p-gutter-md font-body text-body-md"
          >
            {globalError}
          </div>
        )}

        {/* VISTA 1: TABLERO KANBAN (6 ETAPAS) */}
        {viewMode === 'kanban' && (
          <section className="overflow-x-auto pb-gutter-md">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-gutter-md min-w-[300px]">
              {REPAIR_STAGES.map((stage) => {
                const columnItems = filteredRepairs.filter((r) => r.estado === stage);
                const meta = STAGE_LABELS[stage];

                return (
                  <div
                    key={stage}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => onDropColumn(e, stage)}
                    className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-sm flex flex-col gap-gutter-sm min-h-[360px]"
                  >
                    <header className="px-2 py-1.5 flex items-center justify-between gap-gutter-xs border-b border-light-outline-variant">
                      <h2 className="font-headline text-label-lg text-light-on-surface">
                        {meta.adminLabel}
                      </h2>
                      <span className="font-mono text-mono-sm bg-light-surface-container-lowest border border-light-outline-variant px-2 py-0.5 rounded-full tabular-nums">
                        {columnItems.length}
                      </span>
                    </header>

                    <div className="flex flex-col gap-gutter-sm flex-1">
                      {columnItems.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center p-gutter-md text-center border border-dashed border-light-outline-variant rounded text-label-sm text-light-outline">
                          Sin carros en esta etapa
                        </div>
                      ) : (
                        columnItems.map((repair) => (
                          <article
                            key={repair.id}
                            draggable
                            onDragStart={(e) => onDragStart(e, repair.id)}
                            className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-sm flex flex-col gap-gutter-sm cursor-grab active:cursor-grabbing"
                          >
                            <div className="flex items-start justify-between gap-gutter-xs">
                              <span className="font-mono text-mono-sm text-light-on-surface bg-light-surface-container-low border border-light-outline-variant px-2 py-0.5 rounded-sm tabular-nums">
                                {repair.vehiculo.placaDisplay}
                              </span>
                              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                                {repair.orderCode}
                              </span>
                            </div>

                            <div className="flex flex-col gap-0.5">
                              <span className="font-headline text-label-lg text-light-on-surface leading-tight">
                                {repair.vehiculo.marcaModelo}
                              </span>
                              <span className="font-body text-label-sm text-light-on-surface-variant">
                                {repair.cliente.nombre} · {repair.cliente.celular}
                              </span>
                            </div>

                            <div className="text-label-sm bg-light-surface rounded p-2 border border-light-outline-variant flex flex-col gap-1">
                              <span className="font-label text-light-on-surface">
                                {repair.servicio}
                              </span>
                              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                                {repair.fechaCitaLabel} · {repair.franjaHoraria}
                              </span>
                            </div>

                            {repair.cotizacionMontoCop !== null && (
                              <div className="flex items-center justify-between gap-gutter-xs">
                                <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                                  {formatCOP(repair.cotizacionMontoCop)}
                                </span>
                                {repair.cotizacionAprobadaAt && (
                                  <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-[11px]">
                                    Aprobada
                                  </span>
                                )}
                              </div>
                            )}

                            {repair.notaMecanico && (
                              <p className="font-body text-label-sm text-light-on-surface-variant line-clamp-2">
                                {repair.notaMecanico}
                              </p>
                            )}

                            <label className="flex flex-col gap-1">
                              <span className="sr-only">Cambiar etapa</span>
                              <select
                                value={repair.estado}
                                onChange={(e) =>
                                  void handleStageChange(repair.id, e.target.value as RepairStage)
                                }
                                className="w-full rounded border border-light-outline-variant bg-light-surface px-2 py-1 font-label text-label-sm text-light-on-surface focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
                              >
                                {REPAIR_STAGES.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {STAGE_LABELS[opt].adminLabel}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-light-outline-variant">
                              <button
                                type="button"
                                onClick={() => openEditModal(repair)}
                                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low"
                              >
                                <span
                                  className="material-symbols-outlined text-[16px]"
                                  aria-hidden="true"
                                >
                                  edit_note
                                </span>
                                <span>Editar</span>
                              </button>

                              <a
                                href={buildWhatsAppUrl(repair)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded bg-success text-on-success font-label text-label-sm hover:opacity-90"
                              >
                                <span
                                  className="material-symbols-outlined text-[16px]"
                                  aria-hidden="true"
                                >
                                  chat
                                </span>
                                <span>WhatsApp</span>
                              </a>
                            </div>
                          </article>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* VISTA 2: AGENDA ORDENADA POR FECHA Y HORA */}
        {viewMode === 'agenda' && (
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden">
            {agendaRepairs.length === 0 ? (
              <div className="p-gutter-xl text-center font-body text-body-md text-light-on-surface-variant">
                No hay citas o reparaciones que coincidan con tu búsqueda.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface-container-low border-b border-light-outline-variant font-label text-label-md text-light-on-surface">
                      <th className="py-3 px-gutter-md">Fecha y hora</th>
                      <th className="py-3 px-gutter-md">Vehículo</th>
                      <th className="py-3 px-gutter-md">Cliente</th>
                      <th className="py-3 px-gutter-md">Servicio</th>
                      <th className="py-3 px-gutter-md">Cotización</th>
                      <th className="py-3 px-gutter-md">Etapa</th>
                      <th className="py-3 px-gutter-md text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant font-body text-body-md">
                    {agendaRepairs.map((repair) => (
                      <tr key={repair.id} className="hover:bg-light-surface">
                        <td className="py-3 px-gutter-md font-mono text-mono-sm tabular-nums whitespace-nowrap">
                          <div className="text-light-on-surface">{repair.fechaCitaLabel}</div>
                          <div className="text-light-on-surface-variant">
                            {repair.franjaHoraria}
                          </div>
                        </td>
                        <td className="py-3 px-gutter-md">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-mono-sm bg-light-surface-container-low border border-light-outline-variant px-2 py-0.5 rounded-sm tabular-nums">
                              {repair.vehiculo.placaDisplay}
                            </span>
                            <span className="font-label text-light-on-surface">
                              {repair.vehiculo.marcaModelo}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-gutter-md">
                          <div className="text-light-on-surface">{repair.cliente.nombre}</div>
                          <div className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                            {repair.cliente.celular}
                          </div>
                        </td>
                        <td className="py-3 px-gutter-md">
                          <div className="text-light-on-surface">{repair.servicio}</div>
                          {repair.descripcionAveria && (
                            <div className="text-label-sm text-light-on-surface-variant line-clamp-1">
                              {repair.descripcionAveria}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-gutter-md font-mono text-mono-sm tabular-nums whitespace-nowrap">
                          {repair.cotizacionMontoCop !== null
                            ? formatCOP(repair.cotizacionMontoCop)
                            : '—'}
                        </td>
                        <td className="py-3 px-gutter-md">
                          <select
                            value={repair.estado}
                            onChange={(e) =>
                              void handleStageChange(repair.id, e.target.value as RepairStage)
                            }
                            aria-label={`Etapa de ${repair.vehiculo.placaDisplay}`}
                            className="rounded border border-light-outline-variant bg-light-surface px-2.5 py-1.5 font-label text-label-sm text-light-on-surface"
                          >
                            {REPAIR_STAGES.map((opt) => (
                              <option key={opt} value={opt}>
                                {STAGE_LABELS[opt].adminLabel}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-gutter-md text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(repair)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low"
                            >
                              Editar
                            </button>
                            <a
                              href={buildWhatsAppUrl(repair)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-success text-on-success font-label text-label-sm hover:opacity-90"
                            >
                              Avisar por WhatsApp
                            </a>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Modal lateral de edición de nota y cotización */}
      {editingRepair && (
        <div
          className="fixed inset-0 z-50 bg-light-on-surface/40 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
        >
          <div className="w-full max-w-lg bg-light-surface-container-lowest h-full overflow-y-auto border-l border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-md shadow-xl">
            <header className="flex items-start justify-between gap-gutter-sm pb-gutter-md border-b border-light-outline-variant">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-mono-md bg-light-surface-container-low border border-light-outline-variant px-2 py-0.5 rounded-sm tabular-nums">
                    {editingRepair.vehiculo.placaDisplay}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">
                    {editingRepair.orderCode}
                  </span>
                </div>
                <h2
                  id="edit-modal-title"
                  className="font-headline text-title-lg text-light-on-surface"
                >
                  {editingRepair.vehiculo.marcaModelo}
                </h2>
                <span className="font-body text-body-md text-light-on-surface-variant">
                  {editingRepair.cliente.nombre} · {editingRepair.cliente.celular}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setEditingRepair(null)}
                aria-label="Cerrar panel de edición"
                className="w-8 h-8 rounded border border-light-outline-variant flex items-center justify-center hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </header>

            <div className="bg-light-surface border border-light-outline-variant rounded p-gutter-sm flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">
                {editingRepair.servicio}
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                Cita: {editingRepair.fechaCitaLabel} · {editingRepair.franjaHoraria}
              </span>
              {editingRepair.descripcionAveria && (
                <p className="font-body text-label-sm text-light-on-surface-variant pt-1">
                  Reporte cliente: &ldquo;{editingRepair.descripcionAveria}&rdquo;
                </p>
              )}
            </div>

            <div className="border border-light-outline-variant rounded p-gutter-sm bg-light-surface flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-sm text-light-on-surface">
                  Titularidad del vehículo
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowTransferForm((prev) => !prev);
                    setTransferError(null);
                  }}
                  className="font-label text-label-sm text-light-on-surface underline hover:text-primary"
                >
                  {showTransferForm ? 'Ocultar traspaso' : 'Traspasar titularidad'}
                </button>
              </div>

              {transferSuccess && (
                <div className="rounded bg-success-container text-on-success-container p-2 font-body text-label-sm">
                  {transferSuccess}
                </div>
              )}

              {showTransferForm && (
                <form onSubmit={handleTransferSubmit} className="flex flex-col gap-2 pt-1">
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={transferNombre}
                    onChange={(e) => setTransferNombre(e.target.value)}
                    placeholder="Nombre completo del nuevo titular"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 font-body text-body-md text-light-on-surface"
                  />
                  <input
                    type="tel"
                    required
                    value={transferCelular}
                    onChange={(e) => setTransferCelular(e.target.value)}
                    placeholder="Celular (+57 300 000 0000)"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 font-mono text-mono-sm text-light-on-surface"
                  />
                  <textarea
                    rows={2}
                    required
                    minLength={5}
                    value={transferMotivo}
                    onChange={(e) => setTransferMotivo(e.target.value)}
                    placeholder="Motivo obligatorio del traspaso (ej. Compra-venta verificada)"
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 font-body text-label-sm text-light-on-surface"
                  />
                  {transferError && (
                    <div
                      role="alert"
                      className="rounded bg-error-container text-on-error-container border border-error p-2 font-body text-label-sm"
                    >
                      {transferError}
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={isTransferring}
                    className="py-2 px-3 rounded bg-light-secondary text-light-on-secondary font-label text-label-sm hover:opacity-90 disabled:opacity-60"
                  >
                    {isTransferring ? 'Transfiriendo...' : 'Confirmar traspaso auditado'}
                  </button>
                </form>
              )}
            </div>

            <form onSubmit={handleSaveEdit} className="flex flex-col gap-gutter-md flex-1">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Etapa actual
                </span>
                <select
                  value={editEstado}
                  onChange={(e) => setEditEstado(e.target.value as RepairStage)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2.5 font-label text-body-md text-light-on-surface focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
                >
                  {REPAIR_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {STAGE_LABELS[stage].adminLabel}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Nota del mecánico (visible para el cliente)
                </span>
                <textarea
                  rows={4}
                  maxLength={1500}
                  value={editNota}
                  onChange={(e) => setEditNota(e.target.value)}
                  placeholder="Ej.: Revisamos el eje delantero: pastillas al 15%, discos en buen estado. Si apruebas antes de la 1:00 p.m., entregamos hoy a las 4:30 p.m."
                  className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Total cotización en COP (solo números)
                </span>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={editMonto}
                  onChange={(e) => setEditMonto(e.target.value)}
                  placeholder="190400"
                  className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2.5 font-mono text-mono-md tabular-nums text-light-on-surface placeholder:text-light-outline focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Detalle de cotización (repuestos, mano de obra e IVA)
                </span>
                <textarea
                  rows={4}
                  maxLength={2000}
                  value={editDetalle}
                  onChange={(e) => setEditDetalle(e.target.value)}
                  placeholder={
                    'Juego de pastillas delanteras Bosch: $115.000 COP\nMano de obra y limpieza: $45.000 COP\nIVA (19%): $30.400 COP'
                  }
                  className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
                />
              </label>

              {editError && (
                <div
                  role="alert"
                  className="rounded bg-error-container text-on-error-container border border-error p-gutter-sm font-body text-body-md"
                >
                  {editError}
                </div>
              )}

              <div className="mt-auto pt-gutter-md border-t border-light-outline-variant flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setEditingRepair(null)}
                  className="flex-1 py-3 px-gutter-md rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="flex-1 py-3 px-gutter-md rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60"
                >
                  {isSavingEdit ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
