import { NextResponse } from 'next/server';
import { listAllRepairsForAdmin } from '@/lib/repairs-service';
import { getAuthenticatedAdminUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getAuthenticatedAdminUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado. Inicia sesión.' }, { status: 401 });
    }

    const repairs = await listAllRepairsForAdmin();
    return NextResponse.json({ repairs });
  } catch (err) {
    console.error('[GET /api/admin/reparaciones]', err);
    return NextResponse.json(
      { error: 'Error al cargar las reparaciones desde Supabase.' },
      { status: 500 }
    );
  }
}
