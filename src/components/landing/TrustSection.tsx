import Link from 'next/link';
import { CLIENT_REVIEWS, WORKSHOP_INFO } from '@/lib/catalog';

export function TrustSection() {
  return (
    <section
      id="confianza"
      className="py-gutter-xl md:py-section bg-light-surface-container-lowest border-t border-light-outline-variant"
    >
      <div className="max-w-6xl mx-auto px-gutter-md md:px-gutter-lg flex flex-col gap-gutter-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
          {/* Datos reales del taller */}
          <div className="lg:col-span-5 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-lg">
            <div className="flex flex-col gap-gutter-md">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Horario y ubicación
              </h2>

              <div className="flex items-start gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-light-on-surface mt-0.5"
                  aria-hidden="true"
                >
                  schedule
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Horario de atención
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                    {WORKSHOP_INFO.weekdayHours}
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                    {WORKSHOP_INFO.saturdayHours}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-light-on-surface mt-0.5"
                  aria-hidden="true"
                >
                  location_on
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Dirección en Medellín
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    {WORKSHOP_INFO.address}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-light-on-surface mt-0.5"
                  aria-hidden="true"
                >
                  call
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-lg text-light-on-surface">
                    Celular y WhatsApp del taller
                  </span>
                  <a
                    href={WORKSHOP_INFO.phoneHref}
                    className="font-mono text-title-lg text-light-on-surface hover:text-primary tabular-nums transition-colors duration-state-change"
                  >
                    {WORKSHOP_INFO.phoneDisplay}
                  </a>
                </div>
              </div>
            </div>

            <div className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-label-sm text-light-on-surface-variant">
                Fácil ingreso y bahía cubierta para grúa
              </span>
              <Link
                href="/agendar-cita"
                className="font-label text-label-md text-light-on-surface underline hover:text-primary shrink-0"
              >
                Agendar cita
              </Link>
            </div>
          </div>

          {/* Mapa esquemático limpio de ubicación */}
          <div className="lg:col-span-7 bg-light-surface border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-headline text-title-md text-light-on-surface">
                {WORKSHOP_INFO.neighborhood} · {WORKSHOP_INFO.city}, {WORKSHOP_INFO.department}
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                {WORKSHOP_INFO.coordinates}
              </span>
            </div>

            <div className="relative flex-1 min-h-[220px] rounded bg-light-surface-container-low border border-light-outline-variant overflow-hidden flex items-center justify-center p-gutter-lg">
              <div className="w-full h-full flex flex-col justify-between gap-gutter-md">
                <div className="flex items-center justify-between text-label-sm font-mono text-light-on-surface-variant">
                  <span>Av. Regional</span>
                  <span>Metro Exposiciones</span>
                </div>
                <div className="self-center bg-light-surface-container-lowest border border-light-outline-variant rounded-md px-gutter-md py-3 flex items-center gap-gutter-sm shadow-sm">
                  <span className="w-8 h-8 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      location_on
                    </span>
                  </span>
                  <div className="flex flex-col">
                    <span className="font-headline text-label-lg text-light-on-surface">
                      {WORKSHOP_INFO.name}
                    </span>
                    <span className="font-body text-label-sm text-light-on-surface-variant">
                      {WORKSHOP_INFO.shortAddress}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-label-sm font-mono text-light-on-surface-variant">
                  <span>Parqueadero clientes</span>
                  <span>Av. Las Vegas a 3 min</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Reseñas reales de clientes */}
        <div className="flex flex-col gap-gutter-md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
            <h3 className="font-headline text-headline-sm text-light-on-surface">
              Lo que dicen nuestros clientes en Medellín
            </h3>
            <div className="flex items-center gap-gutter-xs">
              <span
                className="material-symbols-outlined material-symbols-filled text-primary text-title-lg"
                aria-hidden="true"
              >
                star
              </span>
              <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                {WORKSHOP_INFO.rating} / 5
              </span>
              <span className="font-body text-body-md text-light-on-surface-variant">
                en {WORKSHOP_INFO.reviewCount} reseñas verificadas
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
            {CLIENT_REVIEWS.map((review) => (
              <article
                key={review.author}
                className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md"
              >
                <p className="font-body text-body-md text-light-on-surface text-pretty">
                  {review.quote}
                </p>
                <footer className="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                  <div className="flex flex-col">
                    <span className="font-label text-label-md text-light-on-surface">
                      {review.author}
                    </span>
                    <span className="font-body text-label-sm text-light-on-surface-variant">
                      {review.vehicle}
                    </span>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    {review.rating}
                  </span>
                </footer>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
