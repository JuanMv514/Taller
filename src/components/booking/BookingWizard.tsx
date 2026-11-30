'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { SERVICES_CATALOG, WORKSHOP_INFO } from '@/lib/catalog';
import { DayAvailability } from '@/lib/repairs-service';
import { extractLast4Digits, formatPlateDisplay } from '@/lib/timezone';

interface BookingWizardProps {
  initialServiceId?: string;
  initialDays: DayAvailability[];
}

interface ConfirmedAppointment {
  reparacionId: string;
  orderCode: string;
  plate: string;
  plateCompact: string;
  vehicleModel: string;
  serviceName: string;
  servicePriceLabel: string;
  appointmentDateLabel: string;
  appointmentSlot: string;
  last4Digits: string;
}

export function BookingWizard({ initialServiceId, initialDays }: BookingWizardProps) {
  const matchedService =
    SERVICES_CATALOG.find((s) => s.id === initialServiceId) ?? SERVICES_CATALOG[0];

  const [days, setDays] = useState<DayAvailability[]>(initialDays);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Paso 1
  const [selectedServiceId, setSelectedServiceId] = useState<string>(matchedService.id);
  const [issueNotes, setIssueNotes] = useState('');

  // Paso 2
  const firstDay = initialDays[0];
  const firstAvailableSlot =
    firstDay?.slots.find((s) => s.available)?.slot ?? firstDay?.slots[0]?.slot ?? '';
  const [selectedDate, setSelectedDate] = useState<string>(firstDay?.isoDate ?? '');
  const [selectedSlot, setSelectedSlot] = useState<string>(firstAvailableSlot);
  const [isRefreshingSlots, setIsRefreshingSlots] = useState(false);

  // Paso 3
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [plate, setPlate] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [acceptedPolicy, setAcceptedPolicy] = useState(false);

  // Estado envío y errores
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedAppointment | null>(null);

  const currentDayObj = days.find((d) => d.isoDate === selectedDate) ?? days[0];

  function goToStep(target: 1 | 2 | 3) {
    setErrorMessage(null);
    setStep(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function refreshAvailability() {
    setIsRefreshingSlots(true);
    try {
      const res = await fetch('/api/citas', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.days)) {
          setDays(data.days);
          const activeDay =
            data.days.find((d: DayAvailability) => d.isoDate === selectedDate) ?? data.days[0];
          if (activeDay) {
            setSelectedDate(activeDay.isoDate);
            const stillAvailable = activeDay.slots.find(
              (s: { slot: string; available: boolean }) => s.slot === selectedSlot && s.available
            );
            if (!stillAvailable) {
              const nextFree = activeDay.slots.find(
                (s: { slot: string; available: boolean }) => s.available
              );
              setSelectedSlot(nextFree?.slot ?? '');
            }
          }
        }
      }
    } catch {
      // Mantiene disponibilidad actual si falla la actualización silenciosa
    } finally {
      setIsRefreshingSlots(false);
    }
  }

  function handleDaySelect(day: DayAvailability) {
    setSelectedDate(day.isoDate);
    setErrorMessage(null);
    const firstFree = day.slots.find((s) => s.available);
    setSelectedSlot(firstFree?.slot ?? '');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (!selectedDate || !selectedSlot) {
      setErrorMessage('Selecciona una fecha y una franja horaria disponible.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/citas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceId: selectedServiceId,
          issueNotes,
          date: selectedDate,
          slot: selectedSlot,
          customerName,
          customerPhone,
          plate: formatPlateDisplay(plate),
          vehicleModel,
          acceptedPolicy,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setErrorMessage(data.error ?? 'No pudimos confirmar tu cita. Revisa los datos.');
        if (response.status === 409) {
          void refreshAvailability();
        }
        return;
      }

      setConfirmed({
        ...data.appointment,
        last4Digits: extractLast4Digits(customerPhone),
      });
      setStep(4);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setErrorMessage(
        'Ocurrió un problema de conexión. Intenta nuevamente o llámanos al +57 300 123 4567.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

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
            <span>Volver</span>
          </Link>

          <div className="flex items-center gap-gutter-sm">
            <span className="w-7 h-7 rounded bg-primary text-on-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                build
              </span>
            </span>
            <span className="font-headline text-title-md text-light-on-surface">Agendar cita</span>
          </div>

          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {step <= 3 ? `Paso ${step} / 3` : 'Agendada'}
          </span>
        </div>
      </header>

      <main className="flex-1 py-gutter-lg md:py-gutter-xl">
        <div className="max-w-3xl mx-auto px-gutter-md flex flex-col gap-gutter-lg">
          <nav aria-label="Progreso de la cita" className="grid grid-cols-3 gap-gutter-sm">
            {[
              { num: 1 as const, code: '01', label: 'Servicio' },
              { num: 2 as const, code: '02', label: 'Fecha y hora' },
              { num: 3 as const, code: '03', label: 'Tus datos' },
            ].map((tab) => {
              const isCurrent = step === tab.num;
              const isCompleted = step > tab.num;
              const canNavigate = step < 4 && tab.num <= step;

              return (
                <button
                  key={tab.num}
                  type="button"
                  disabled={!canNavigate}
                  onClick={() => {
                    if (canNavigate) goToStep(tab.num);
                  }}
                  className={
                    isCurrent
                      ? 'text-left p-gutter-sm rounded border-2 border-light-on-surface bg-light-surface-container-lowest transition-colors duration-state-change'
                      : isCompleted
                        ? 'text-left p-gutter-sm rounded border border-success bg-success-container transition-colors duration-state-change'
                        : 'text-left p-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-low transition-colors duration-state-change disabled:cursor-default'
                  }
                >
                  <span className="block font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                    {tab.code}
                  </span>
                  <span
                    className={`block font-label text-label-md ${
                      isCurrent || isCompleted
                        ? 'text-light-on-surface'
                        : 'text-light-on-surface-variant'
                    }`}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </nav>

          {step === 1 && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-md text-light-on-surface">
                  ¿Qué necesita tu carro?
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Elige un servicio con tarifa de referencia en COP o cuéntanos qué falla notas.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-gutter-sm" role="radiogroup" aria-label="Servicios">
                {SERVICES_CATALOG.map((service) => {
                  const selected = service.id === selectedServiceId;
                  return (
                    <button
                      key={service.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setSelectedServiceId(service.id)}
                      className={`text-left bg-light-surface-container-lowest rounded-md p-gutter-md flex items-center justify-between gap-gutter-md transition-colors duration-state-change ${
                        selected
                          ? 'border-2 border-light-on-surface'
                          : 'border border-light-outline-variant hover:border-light-on-surface'
                      }`}
                    >
                      <div className="flex flex-col gap-gutter-xs">
                        <h2 className="font-headline text-title-md text-light-on-surface">
                          {service.name}
                        </h2>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {service.shortDescription}
                        </p>
                      </div>
                      <span className="font-mono text-mono-sm text-light-on-surface tabular-nums whitespace-nowrap">
                        {service.priceLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              <label className="flex flex-col gap-gutter-xs bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md">
                <span className="font-label text-label-md text-light-on-surface">
                  Descripción breve de la falla (opcional)
                </span>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={issueNotes}
                  onChange={(e) => setIssueNotes(e.target.value)}
                  placeholder="Ej.: Chillido al frenar en bajada o testigo del motor encendido..."
                  className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  void refreshAvailability();
                  goToStep(2);
                }}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 transition-colors duration-state-change"
              >
                <span>Elegir fecha y hora</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </section>
          )}

          {step === 2 && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-md text-light-on-surface">
                  ¿Cuándo traes tu carro?
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Horario Medellín (America/Bogota): {WORKSHOP_INFO.compactHours}
                </p>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md">
                <span className="font-label text-label-md text-light-on-surface">
                  Día disponible
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
                  {days.map((day) => {
                    const isSelected = day.isoDate === selectedDate;
                    return (
                      <button
                        key={day.isoDate}
                        type="button"
                        onClick={() => handleDaySelect(day)}
                        className={`p-gutter-sm rounded bg-light-surface-container-lowest text-left transition-colors duration-state-change ${
                          isSelected
                            ? 'border-2 border-light-on-surface'
                            : 'border border-light-outline-variant hover:border-light-on-surface'
                        }`}
                      >
                        <span className="block font-label text-label-sm text-light-on-surface-variant">
                          {day.dayName}
                        </span>
                        <span className="block font-mono text-mono-md text-light-on-surface tabular-nums">
                          {day.shortDate}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-md text-light-on-surface">
                    Franja horaria disponible
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-body text-label-sm text-on-success-container">
                    <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
                    {isRefreshingSlots ? 'Actualizando...' : 'Cupos libres'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm">
                  {currentDayObj?.slots.map((item) => {
                    const isSelected = item.slot === selectedSlot && item.available;
                    if (!item.available) {
                      return (
                        <button
                          key={item.slot}
                          type="button"
                          disabled
                          className="py-3 px-2 rounded border border-light-outline-variant bg-light-surface-container-low font-mono text-mono-sm text-light-outline tabular-nums line-through opacity-60 cursor-not-allowed"
                        >
                          {item.slot}
                        </button>
                      );
                    }
                    return (
                      <button
                        key={item.slot}
                        type="button"
                        onClick={() => {
                          setSelectedSlot(item.slot);
                          setErrorMessage(null);
                        }}
                        className={`py-3 px-2 rounded bg-light-surface-container-lowest font-mono text-mono-sm text-light-on-surface tabular-nums flex items-center justify-center gap-1.5 transition-colors duration-state-change ${
                          isSelected
                            ? 'border-2 border-light-on-surface'
                            : 'border border-light-outline-variant hover:border-light-on-surface'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
                        {item.slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded bg-error-container text-on-error-container border border-error p-gutter-md font-body text-body-md"
                >
                  {errorMessage}
                </div>
              )}

              <div className="grid grid-cols-3 gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="col-span-1 py-3.5 px-3 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
                >
                  Atrás
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedSlot) {
                      setErrorMessage('Por favor elige una franja horaria disponible.');
                      return;
                    }
                    goToStep(3);
                  }}
                  className="col-span-2 inline-flex items-center justify-center gap-gutter-sm py-3.5 px-gutter-md rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
                >
                  <span>Continuar a datos</span>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
              </div>
            </section>
          )}

          {step === 3 && (
            <section className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h1 className="font-headline text-headline-md text-light-on-surface">
                  Datos de contacto y vehículo
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Con tu placa y celular podrás seguir la reparación en vivo.
                </p>
              </div>

              <form
                onSubmit={handleSubmit}
                className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
              >
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">
                    Nombre completo
                  </span>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ej.: Mateo Posada"
                    className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface">Celular</span>
                  <div className="relative flex items-center">
                    <span
                      className="material-symbols-outlined absolute left-3 text-title-lg text-light-outline"
                      aria-hidden="true"
                    >
                      call
                    </span>
                    <input
                      type="tel"
                      required
                      inputMode="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+57 300 123 4567"
                      className="w-full rounded border border-light-outline-variant bg-light-surface pl-10 pr-3 py-2.5 font-mono text-mono-md tabular-nums text-light-on-surface placeholder:text-light-outline focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
                    />
                  </div>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs">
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

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface">
                      Marca y modelo
                    </span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={vehicleModel}
                      onChange={(e) => setVehicleModel(e.target.value)}
                      placeholder="Ej.: Mazda 3 Touring 2.0"
                      className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
                    />
                  </label>
                </div>

                <label className="flex items-start gap-gutter-sm pt-gutter-xs cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={acceptedPolicy}
                    onChange={(e) => setAcceptedPolicy(e.target.checked)}
                    className="mt-1 rounded border-light-outline-variant text-light-on-surface focus:ring-primary"
                  />
                  <span className="font-body text-label-sm text-light-on-surface-variant">
                    Acepto la política de tratamiento de datos para agendar esta cita y recibir
                    avisos de mi vehículo.
                  </span>
                </label>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded bg-error-container text-on-error-container border border-error p-gutter-md font-body text-body-md"
                  >
                    {errorMessage}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-sm">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => goToStep(2)}
                    className="col-span-1 py-3.5 px-3 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low disabled:opacity-60"
                  >
                    Atrás
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="col-span-2 inline-flex items-center justify-center gap-gutter-sm py-3.5 px-gutter-md rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <span>{isSubmitting ? 'Confirmando...' : 'Confirmar cita'}</span>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      check
                    </span>
                  </button>
                </div>
              </form>
            </section>
          )}

          {step === 4 && confirmed && (
            <section className="flex flex-col gap-gutter-md">
              <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-lg">
                <div className="flex flex-col items-start gap-gutter-sm">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-md">
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      check_circle
                    </span>
                    Cita agendada
                  </span>
                  <h1 className="font-headline text-headline-md text-light-on-surface">
                    Te esperamos en {WORKSHOP_INFO.name}
                  </h1>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Tu turno quedó registrado con el código{' '}
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                      {confirmed.orderCode}
                    </span>
                    . Puedes consultar su avance en cualquier momento.
                  </p>
                </div>

                <div className="bg-light-surface border border-light-outline-variant rounded p-gutter-md flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
                    <span className="font-body text-body-md text-light-on-surface-variant">
                      Servicio
                    </span>
                    <span className="font-label text-label-lg text-light-on-surface text-right">
                      {confirmed.serviceName} ({confirmed.servicePriceLabel})
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
                    <span className="font-body text-body-md text-light-on-surface-variant">
                      Fecha y hora
                    </span>
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums text-right">
                      {confirmed.appointmentDateLabel} · {confirmed.appointmentSlot}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
                    <span className="font-body text-body-md text-light-on-surface-variant">
                      Vehículo
                    </span>
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums text-right">
                      {confirmed.plate} · {confirmed.vehicleModel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-body text-body-md text-light-on-surface-variant">
                      Dirección
                    </span>
                    <span className="font-body text-body-md text-light-on-surface text-right">
                      {WORKSHOP_INFO.address}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-gutter-sm">
                  <Link
                    href={`/seguir-mi-carro?placa=${encodeURIComponent(confirmed.plateCompact)}&digitos=${encodeURIComponent(confirmed.last4Digits)}`}
                    className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 transition-colors duration-state-change"
                  >
                    <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                      directions_car
                    </span>
                    <span>Seguir mi carro en directo</span>
                  </Link>
                  <Link
                    href="/"
                    className="w-full inline-flex items-center justify-center px-gutter-lg py-3 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
                  >
                    Volver al inicio
                  </Link>
                </div>
              </article>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
