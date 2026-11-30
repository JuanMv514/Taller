import { redirect } from 'next/navigation';
import { AdminLoginForm } from '@/components/admin/AdminLoginForm';
import { requireAdminPage } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage() {
  const auth = await requireAdminPage();
  if (auth.status === 'authorized') {
    redirect('/admin');
  }

  return (
    <AdminLoginForm
      forbiddenEmail={auth.status === 'forbidden' ? auth.email : null}
    />
  );
}
