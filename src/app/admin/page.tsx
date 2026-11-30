import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminDashboard } from '@/components/admin/AdminDashboard';
import { AdminRepairRecord, listAllRepairsForAdmin } from '@/lib/repairs-service';
import { requireAdminPage } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const auth = await requireAdminPage();

  if (auth.status === 'unauthenticated') {
    redirect('/admin/login');
  }

  if (auth.status === 'forbidden') {
    return (
      <div className="min-h-screen bg-light-surface flex flex-col justify-center px-gutter-md py-gutter-xl">
        <div className="max-w-md w-full mx-auto bg-light-surface-container-lowest border border-error rounded-md p-gutter-lg flex flex-col gap-gutter-md text-center">
          <span className="font-mono text-mono-md text-error">403 · Acceso denegado</span>
          <h1 className="font-headline text-headline-sm text-light-on-surface">
            Sin permisos de administrador
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            La cuenta <span className="font-mono">{auth.email}</span> no tiene rol{' '}
            <span className="font-mono">admin</span> activo en el sistema.
          </p>
          <div className="flex flex-col gap-gutter-sm pt-2">
            <Link
              href="/admin/login"
              className="py-2.5 px-gutter-md rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
            >
              Cambiar de cuenta
            </Link>
            <Link
              href="/"
              className="py-2.5 px-gutter-md rounded border border-light-outline-variant bg-light-surface font-label text-label-md text-light-on-surface"
            >
              Volver al inicio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  let initialRepairs: AdminRepairRecord[] = [];
  let initialLoadError: string | null = null;

  try {
    initialRepairs = await listAllRepairsForAdmin();
  } catch (err) {
    initialLoadError =
      err instanceof Error
        ? err.message
        : 'No pudimos conectar con las tablas en Supabase. Verifica que ejecutaste las migraciones.';
  }

  return (
    <AdminDashboard
      initialRepairs={initialRepairs}
      userEmail={auth.actor.email}
      initialLoadError={initialLoadError}
    />
  );
}
