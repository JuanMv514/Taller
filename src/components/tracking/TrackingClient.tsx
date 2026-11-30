'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { WORKSHOP_INFO } from '@/lib/catalog';
import { PublicTrackingOrder } from '@/lib/repairs-service';
import { STAGE_LABELS } from '@/lib/schemas';
import { formatPlateDisplay } from '@/lib/timezone';
import { ProgressStepper } from './ProgressStepper';
import { QuoteCard } from './QuoteCard';

interface TrackingClientProps {
  initialPlate?: string;
  initialDigits?: string;
}

export function TrackingClient({ initialPlate = '', initialDigits = '' }: TrackingClientProps) {
  const [plate, setPlate] = useState(initialPlate ? formatPlateDisplay(initialPlate) : '');
  const [last4Digits, setLast4Digits] = useState(initialDigits);
  const [order, setOrder] = useState<PublicTrackingOrder | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [isApproving, setIsApproving] = useState(false);
  const [approveError, setApproveError] = useState<string | null>(null);

  const [verifiedCredentials, setVerifiedCredentials] = useState<{
    plate: string;
    last4Digits: string;
  } | null>(null);

  const lookupOrder = useCallback(async (targetPlate: string, targetDigits: string) => {
    setSearchError(null);
    setApproveError(null);
    setIsSearching(true);

    try {
      const response = await fetch('/api/seguimiento', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plate: targetPlate.trim(),
          last4Digits: targetDigits.trim(),
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setOrder(null);
        setVerifiedCredentials(null);
        setSearchError(data.error ?? 'No pudimos consultar el estado del vehículo.');
        return;
      }

      setOrder(data.order);
      setVerifiedCredentials({
        plate: data.order.plateCompact,
        last4Digits: targetDigits.trim(),
      });
    } catch {
      setSearchError(
        'Error de conexión al consultar tu vehículo. Intenta nuevamente en unos segundos.'
      );
    } finally {
      setIsSearching(false);
    }
  }, []);

  useEffect(() => {
    if (initialPlate && initialDigits) {
      void lookupOrder(initialPlate, initialDigits);
    }
  }, [initialPlate, initialDigits, lookupOrder]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    void lookupOrder(plate, last4Digits);
  }

  async function handleApproveQuote() {
    if (!order || !verifiedCredentials) return;
    setApproveError(null);
    setIsApproving(true);

    try {
      const response = await fetch('/api/aprobar-cotizacion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reparacionId: order.reparacionId,
          plate: verifiedCredentials.plate,
          last4Digits: verifiedCredentials.last4Digits,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setApproveError(data.error ?? 'No pudimos aprobar la cotización. Intenta de nuevo.');
        return;
      }

      setOrder(data.order);
    } catch {
      setApproveError('Sin conexión con el servidor del taller. Intenta nuevamente.');
    } finally {
      setIsApproving(false);
    }
  }

  const stageMeta = order ? STAGE_LABELS[order.stage] : null;
  const isSuccessBadge =
    order?.stage === 'en_reparacion' ||
    order?.stage === 'listo_para_recoger' ||
    order?.stage === 'entregado';

  return (
    <div className="min-h-screen flex flex-col pb-20">
      <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-3xl mx-auto px-gutter-md h-16 flex items-center justify-between gap-gutter-sm">
          <Link
            href="/"
            className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-on-surface hover:text-primary transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              arrow_back
            </span>
            <span>Inicio</span>
          </Link>

          <div className="flex items-center gap-gutter-sm">
            <span className="w-7 h-7 rounded bg-primary text-on-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                directions_car
              </span>
            </span>
            <span className="font-headline text-title-md text-light-on-surface">
              Seguir mi carro
            </span>
          </div>

          <a
            href={WORKSHOP_INFO.phoneHref}
            className="font-mono text-mono-sm text-light-on-surface-variant hover:text-light-on-surface tabular-nums"
          >
            {WORKSHOP_INFO.phoneDisplay}
          </a>
        </div>
      </header>

      <main className="flex-1 py-gutter-lg md:py-gutter-xl">
        <div className="max-w-3xl mx-auto px-gutter-md flex flex-col gap-gutter-lg">
          <section
            aria-label="Buscar vehículo"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-sm text-light-on-surface">
                Estado en tiempo real
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Ingresa tu placa y los últimos 4 dígitos del celular registrado en la cita.
              </p>
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm items-end"
            >
              <label className="sm:col-span-5 flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">Placa</span>
                <input
                  type="text"
                  required
                  maxLength={7}
                  value={plate}
                  onChange={(e) => setPlate(e.target.value.toUpperCase())}
                  placeholder="ABC 123"
                  className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2.5 font-mono text-mono-md uppercase tabular-nums text-light-on-surface placeholder:text-light-outline focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
                />
              </label>

              <label className="sm:col-span-4 flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface">
                  Últimos 4 dígitos del celular
                </span>
                <input
                  type="tel"
                  required
                  maxLength={4}
                  inputMode="numeric"
                  value={last4Digits}
                  onChange={(e) => setLast4Digits(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="4567"
                  className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2.5 font-mono text-mono-md tabular-nums text-light-on-surface placeholder:text-light-outline focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
                />
              </label>

              <button
                type="submit"
                disabled={isSearching}
                className="sm:col-span-3 inline-flex items-center justify-center gap-gutter-xs py-2.5 px-gutter-md rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 transition-colors duration-state-change disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  search
                </span>
                <span>{isSearching ? 'Buscando...' : 'Consultar'}</span>
              </button>
            </form>

            {searchError && (
              <div
                role="alert"
                className="rounded bg-error-container text-on-error-container border border-error p-gutter-md font-body text-body-md"
              >
                {searchError}
              </div>
            )}
          </section>

          {order && stageMeta && (
            <section className="flex flex-col gap-gutter-md" aria-live="polite">
              <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-md border-b border-light-outline-variant">
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="font-mono text-mono-md text-light-on-surface bg-light-surface-container-low border border-light-outline-variant px-2.5 py-1 rounded-sm tabular-nums">
                        {order.plate}
                      </span>
                      <span className="font-headline text-title-md text-light-on-surface">
                        {order.vehicleModel}
                      </span>
                    </div>
                    <span className="font-body text-label-sm text-light-on-surface-variant">
                      Orden {order.orderCode} · {order.intakeLabel} · {order.serviceName}
                    </span>
                  </div>

                  <span
                    role="status"
                    className={
                      isSuccessBadge
                        ? 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-md'
                        : 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-container text-on-primary-container font-label text-label-md'
                    }
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${isSuccessBadge ? 'bg-success' : 'bg-primary'}`}
                      aria-hidden="true"
                    />
                    <span>{stageMeta.badgeLabel}</span>
                  </span>
                </div>

                <ProgressStepper currentStage={order.stage} />
              </article>

              <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-sm">
                <header className="flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span
                      className="material-symbols-outlined text-light-on-surface text-title-lg"
                      aria-hidden="true"
                    >
                      handyman
                    </span>
                    <h2 className="font-headline text-title-lg text-light-on-surface">
                      Nota del mecánico
                    </h2>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {order.noteTimestamp}
                  </span>
                </header>
                <p className="font-body text-body-md text-light-on-surface whitespace-pre-line text-pretty">
                  {order.mechanicNote}
                </p>
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  Taller Motor Norte · Barrio Colombia, Medellín
                </span>
              </article>

              <QuoteCard
                cotizacionMontoCop={order.cotizacionMontoCop}
                cotizacionDetalle={order.cotizacionDetalle}
                cotizacionAprobadaAt={order.cotizacionAprobadaAt}
                stage={order.stage}
                isApproving={isApproving}
                approveError={approveError}
                onApprove={handleApproveQuote}
              />
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
