'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { WORKSHOP_INFO } from '@/lib/catalog';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

interface AdminLoginFormProps {
  forbiddenEmail?: string | null;
}

export function AdminLoginForm({ forbiddenEmail = null }: AdminLoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeForbiddenEmail, setActiveForbiddenEmail] = useState<string | null>(
    forbiddenEmail
  );

  async function handleSignOutCurrent() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    setActiveForbiddenEmail(null);
    router.refresh();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMessage(
          'Correo o contraseña incorrectos. Verifica tus credenciales de Supabase Auth.'
        );
        return;
      }

      router.push('/admin');
      router.refresh();
    } catch {
      setErrorMessage('No pudimos iniciar sesión en este momento. Intenta de nuevo.');
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-light-surface flex flex-col justify-center px-gutter-md py-gutter-xl">
      <div className="w-full max-w-md mx-auto flex flex-col gap-gutter-lg">
        <div className="flex flex-col items-center text-center gap-gutter-sm">
          <span className="w-12 h-12 rounded bg-primary text-on-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
              build
            </span>
          </span>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Panel Interno · {WORKSHOP_INFO.name}
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Ingresa con tu cuenta de administrador para gestionar citas, cotizaciones y entregas.
          </p>
        </div>

        {activeForbiddenEmail && (
          <div
            role="alert"
            className="rounded bg-error-container text-on-error-container border border-error p-gutter-md flex flex-col gap-gutter-sm"
          >
            <p className="font-body text-body-md">
              La sesión actual (<span className="font-mono">{activeForbiddenEmail}</span>) no
              tiene rol <span className="font-mono">admin</span> activo.
            </p>
            <button
              type="button"
              onClick={() => void handleSignOutCurrent()}
              className="self-start px-3 py-1.5 rounded bg-light-secondary text-light-on-secondary font-label text-label-md"
            >
              Cerrar sesión actual
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Correo electrónico
            </span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@tallermotornorte.co"
              className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">Contraseña</span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded border border-light-outline-variant bg-light-surface px-3 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-on-surface focus:ring-1 focus:ring-light-on-surface"
            />
          </label>

          {errorMessage && (
            <div
              role="alert"
              className="rounded bg-error-container text-on-error-container border border-error p-gutter-sm font-body text-body-md"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full inline-flex items-center justify-center gap-gutter-sm py-3 px-gutter-md rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 transition-colors duration-state-change disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              lock_open
            </span>
            <span>{isLoading ? 'Ingresando...' : 'Ingresar al panel'}</span>
          </button>
        </form>

        <div className="text-center">
          <Link
            href="/"
            className="font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface underline"
          >
            Volver al sitio público
          </Link>
        </div>
      </div>
    </div>
  );
}
