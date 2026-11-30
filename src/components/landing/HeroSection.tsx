import Link from 'next/link';
import { WORKSHOP_INFO } from '@/lib/catalog';

export function HeroSection() {
  return (
    <section className="py-gutter-lg md:py-section border-b border-light-outline-variant bg-light-surface-container-lowest">
      <div className="max-w-6xl mx-auto px-gutter-md md:px-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
        <div className="lg:col-span-7 flex flex-col gap-gutter-md md:gap-gutter-lg">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span
              role="status"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
              <span>Abierto hoy hasta las 5:30 p.m.</span>
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {WORKSHOP_INFO.rating} ★ ({WORKSHOP_INFO.reviewCount} reseñas en Medellín)
            </span>
          </div>

          <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
            Tu carro, en buenas manos. Y siempre sabrás cómo va.
          </h1>

          <p className="font-body text-body-md md:text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
            Cotización clara antes de empezar a trabajar y seguimiento en directo desde tu celular:
            sabes cuándo entra a escáner, qué repuesto necesita y el valor exacto antes de aprobar
            nada.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm sm:gap-gutter-md">
            <Link
              href="/agendar-cita"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded bg-primary text-on-primary font-label text-label-lg whitespace-nowrap transition-colors duration-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-on-surface"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                calendar_month
              </span>
              <span>Agendar cita</span>
            </Link>

            <Link
              href="/seguir-carro"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg whitespace-nowrap transition-colors duration-state-change hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-on-surface"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                directions_car
              </span>
              <span>Seguir mi carro</span>
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-gutter-md pt-gutter-md border-t border-light-outline-variant">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-mono text-title-lg text-light-on-surface tabular-nums">100%</span>
              <span className="font-body text-label-sm text-light-on-surface-variant">
                Cotización previa
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                Garantía
              </span>
              <span className="font-body text-label-sm text-light-on-surface-variant">
                En repuestos y obra
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-mono text-title-lg text-light-on-surface tabular-nums">
                En vivo
              </span>
              <span className="font-body text-label-sm text-light-on-surface-variant">
                Estado en tu celular
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-md overflow-hidden border border-light-outline-variant bg-light-surface-container-low">
            <img
              src={WORKSHOP_INFO.heroImageUrl}
              alt="Mecánico revisando un vehículo en las instalaciones de Taller Motor Norte en Barrio Colombia, Medellín"
              className="w-full h-56 sm:h-80 lg:h-96 object-cover"
            />
            <div className="p-gutter-md bg-light-surface-container-lowest border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-on-success-container text-title-lg"
                  aria-hidden="true"
                >
                  verified
                </span>
                <span className="font-label text-label-md text-light-on-surface">
                  Repuestos originales y homologados Bosch / Valeo
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
