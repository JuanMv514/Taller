import Link from 'next/link';
import { WORKSHOP_INFO } from '@/lib/catalog';

export function Footer() {
  return (
    <footer className="bg-light-surface border-t border-light-outline-variant py-gutter-lg">
      <div className="max-w-6xl mx-auto px-gutter-md md:px-gutter-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-headline text-label-lg text-light-on-surface">
            {WORKSHOP_INFO.name}
          </span>
          <span className="font-body text-label-sm text-light-on-surface-variant">
            {WORKSHOP_INFO.shortAddress}, {WORKSHOP_INFO.city} · Cel. {WORKSHOP_INFO.phoneDisplay}
          </span>
        </div>
        <div className="flex items-center gap-gutter-md">
          <Link
            href="/agendar-cita"
            className="font-label text-label-md text-light-on-surface hover:text-primary transition-colors duration-state-change"
          >
            Agendar cita
          </Link>
          <Link
            href="/seguir-carro"
            className="font-label text-label-md text-light-on-surface hover:text-primary transition-colors duration-state-change"
          >
            Seguir mi carro
          </Link>
        </div>
      </div>
    </footer>
  );
}
