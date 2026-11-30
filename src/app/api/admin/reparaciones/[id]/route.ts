import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { updateRepairForAdmin } from '@/lib/repairs-service';
import { adminUpdateRepairSchema } from '@/lib/schemas';
import { getAuthenticatedAdminUser } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const uuidSchema = z.string().uuid('ID de reparación inválido.');

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedAdminUser();
    if (!user) {
      return NextResponse.json({ error: 'No autorizado. Inicia sesión.' }, { status: 401 });
    }

    const { id } = await context.params;
    const idCheck = uuidSchema.safeParse(id);
    if (!idCheck.success) {
      return NextResponse.json({ error: 'ID de reparación inválido.' }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
    }

    const parsed = adminUpdateRepairSchema.safeParse(body);
    if (!parsed.success) {
      const flattened = parsed.error.flatten();
      const firstError =
        Object.values(flattened.fieldErrors).flat()[0] ??
        'Revisa los campos de la reparación.';
      return NextResponse.json(
        { error: firstError, fieldErrors: flattened.fieldErrors },
        { status: 400 }
      );
    }

    const result = await updateRepairForAdmin(idCheck.data, parsed.data);
    if (!result.ok) {
      return NextResponse.json({ error: result.message }, { status: result.status });
    }

    return NextResponse.json({ repair: result.repair });
  } catch (err) {
    console.error('[PATCH /api/admin/reparaciones/[id]]', err);
    return NextResponse.json(
      { error: 'No se pudo actualizar la reparación.' },
      { status: 500 }
    );
  }
}
