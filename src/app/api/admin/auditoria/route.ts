import { NextRequest, NextResponse } from 'next/server';
import { listAuditLogsForAdmin } from '@/lib/audit-service';
import { requireAdminApi } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/**
 * Bitácora de auditoría estrictamente de solo lectura (append-only).
 * No existen métodos POST, PATCH ni DELETE para audit_logs.
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminApi();
    if (!auth.ok) {
      return auth.response;
    }

    const rawLimit = Number(request.nextUrl.searchParams.get('limit') ?? '50');
    const limit = Number.isFinite(rawLimit) ? rawLimit : 50;

    const logs = await listAuditLogsForAdmin(limit);
    return NextResponse.json({ logs });
  } catch (err) {
    console.error('[GET /api/admin/auditoria]', err);
    return NextResponse.json(
      { error: 'No pudimos consultar la bitácora de auditoría.' },
      { status: 500 }
    );
  }
}
