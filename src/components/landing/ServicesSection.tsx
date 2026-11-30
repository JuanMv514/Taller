import Link from 'next/link';
import { SERVICES_CATALOG } from '@/lib/catalog';

export function ServicesSection() {
  return (
    <section id="servicios" className="py-gutter-xl md:py-section">
      <div className="max-w-6xl mx-auto px-gutter-md md:px-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md md:text-headline-lg text-light-on-surface">
              Servicios frecuentes y tarifas claras
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-prose">
              Sin sorpresas ni sobrecostos. Elige el servicio que necesita tu carro y agenda tu
              turno en menos de un minuto.
            </p>
          </div>
          <Link
            href="/agendar-cita"
            className="font-label text-label-lg text-light-on-surface hover:text-primary inline-flex items-center gap-gutter-xs shrink-0 transition-colors duration-state-change"
          >
            <span>Ver todos o describir otra falla</span>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch">
          {SERVICES_CATALOG.map((service) => (
            <article
              key={service.id}
              className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-sm">
                <header className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span
                      className="material-symbols-outlined text-light-on-surface text-title-lg shrink-0"
                      aria-hidden="true"
                    >
                      {service.icon}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface bg-light-surface-container-low px-gutter-sm py-1 rounded-sm tabular-nums whitespace-nowrap">
                      {service.priceLabel}
                    </span>
                  </div>
                  <h3 className="font-headline text-title-lg text-light-on-surface">
                    {service.name}
                  </h3>
                </header>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  {service.fullDescription}
                </p>
              </div>

              <footer className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
                {service.badgeTone === 'success' ? (
                  <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-success-container">
                    <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                    {service.badgeText}
                  </span>
                ) : (
                  <span className="font-body text-label-sm text-light-on-surface-variant">
                    {service.badgeText}
                  </span>
                )}

                <Link
                  href={`/agendar-cita?servicio=${service.id}`}
                  className="inline-flex items-center gap-gutter-xs px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-90 transition-colors duration-state-change"
                >
                  <span>Agendar</span>
                </Link>
              </footer>
            </article>
          ))}

          {/* Tarjeta resumen seguimiento */}
          <article className="h-full bg-light-secondary text-light-on-secondary rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-sm">
              <span
                className="material-symbols-outlined text-primary text-headline-md"
                aria-hidden="true"
              >
                timeline
              </span>
              <h3 className="font-headline text-title-lg">¿Ya dejaste tu carro en el taller?</h3>
              <p className="font-body text-body-md text-light-surface-container text-pretty">
                Ingresa tu placa y los últimos 4 dígitos de tu celular para ver en qué etapa va y
                aprobar tu cotización.
              </p>
            </div>
            <Link
              href="/seguir-carro"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 transition-colors duration-state-change"
            >
              <span>Seguir mi carro</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </article>
        </div>
      </div>
    </section>
  );
}
