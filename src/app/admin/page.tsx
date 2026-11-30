import { redirect } from 'next/navigation';
import { AdminDashboard } from '@/components/admin/AdminDashboard';
import { AdminRepairRecord, listAllRepairsForAdmin } from '@/lib/repairs-service';
import { getAuthenticatedAdminUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const user = await getAuthenticatedAdminUser();
  if (!user) {
    redirect('/admin/login');
  }

  let initialRepairs: AdminRepairRecord[] = [];
  let initialLoadError: string | null = null;

  try {
    initialRepairs = await listAllRepairsForAdmin();
  } catch (err) {
    initialLoadError =
      err instanceof Error
        ? err.message
        : 'No pudimos conectar con las tablas en Supabase. Verifica que ejecutaste supabase/schema.sql.';
  }

  return (
    <AdminDashboard
      initialRepairs={initialRepairs}
      userEmail={user.email ?? 'Administrador'}
      initialLoadError={initialLoadError}
    />
  );
}
