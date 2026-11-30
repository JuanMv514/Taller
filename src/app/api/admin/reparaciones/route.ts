import { NextResponse } from 'next/server';
import { listAllRepairsForAdmin } from '@/lib/repairs-service';
import { requireAdminApi } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const auth = await requireAdminApi();
    if (!auth.ok) {
      return auth.response;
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
