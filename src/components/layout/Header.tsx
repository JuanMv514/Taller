import Link from 'next/link';
import { WORKSHOP_INFO } from '@/lib/catalog';

export function Header() {
  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
      <div className="max-w-6xl mx-auto px-gutter-md md:px-gutter-lg h-16 flex items-center justify-between gap-gutter-sm">
        <Link
          href="/"
          className="flex items-center gap-gutter-sm shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
        >
          <span className="w-9 h-9 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              build
            </span>
          </span>
          <div className="flex flex-col">
            <span className="font-headline text-title-md text-light-on-surface leading-none whitespace-nowrap">
              {WORKSHOP_INFO.name}
            </span>
            <span className="hidden sm:block font-body text-label-sm text-light-on-surface-variant leading-none mt-1">
              {WORKSHOP_INFO.neighborhood} · {WORKSHOP_INFO.city}
            </span>
          </div>
        </Link>

        <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-gutter-lg">
          <Link
            href="/#servicios"
            className="font-label text-label-lg text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change"
          >
            Servicios
          </Link>
          <Link
            href="/seguir-carro"
            className="font-label text-label-lg text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change"
          >
            Seguir mi carro
          </Link>
          <Link
            href="/#confianza"
            className="font-label text-label-lg text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change"
          >
            Horario y ubicación
          </Link>
        </nav>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <Link
            href="/seguir-carro"
            className="md:hidden inline-flex items-center justify-center px-2.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface whitespace-nowrap"
          >
            Mi carro
          </Link>
          <Link
            href="/agendar-cita"
            className="inline-flex items-center justify-center gap-gutter-xs px-3 sm:px-gutter-md py-2.5 rounded bg-primary text-on-primary font-label text-label-md sm:text-label-lg whitespace-nowrap transition-colors duration-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-on-surface"
          >
            <span>Agendar cita</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
