import { NextRequest, NextResponse } from 'next/server';
import {
  listWorkshopConfigForAdmin,
  upsertWorkshopConfigForAdmin,
} from '@/lib/repairs-service';
import { updateWorkshopConfigSchema } from '@/lib/schemas';
import { requireAdminApi } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const auth = await requireAdminApi();
    if (!auth.ok) {
      return auth.response;
    }

    const configs = await listWorkshopConfigForAdmin();
    return NextResponse.json({ configs });
  } catch (err) {
    console.error('[GET /api/admin/configuracion]', err);
    return NextResponse.json(
      { error: 'Error al consultar la configuración del taller.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAdminApi();
    if (!auth.ok) {
      return auth.response;
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
    }

    const parsed = updateWorkshopConfigSchema.safeParse(body);
    if (!parsed.success) {
      const flattened = parsed.error.flatten();
      const firstError =
        Object.values(flattened.fieldErrors).flat()[0] ??
        'Revisa los parámetros de configuración.';
      return NextResponse.json(
        { error: firstError, fieldErrors: flattened.fieldErrors },
        { status: 400 }
      );
    }

    const result = await upsertWorkshopConfigForAdmin(parsed.data, auth.actor);
    if (!result.ok) {
      return NextResponse.json({ error: result.message }, { status: result.status });
    }

    return NextResponse.json({ config: result.config });
  } catch (err) {
    console.error('[PATCH /api/admin/configuracion]', err);
    return NextResponse.json(
      { error: 'Error al actualizar la configuración del taller.' },
      { status: 500 }
    );
  }
}
