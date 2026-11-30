import { redirect } from 'next/navigation';
import { AdminLoginForm } from '@/components/admin/AdminLoginForm';
import { getAuthenticatedAdminUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminLoginPage() {
  const user = await getAuthenticatedAdminUser();
  if (user) {
    redirect('/admin');
  }

  return <AdminLoginForm />;
}
