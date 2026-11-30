import { NextRequest, NextResponse } from 'next/server';
import { transferVehicleOwnershipForAdmin } from '@/lib/repairs-service';
import { transferVehicleOwnershipSchema } from '@/lib/schemas';
import { requireAdminApi } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminApi();
    if (!auth.ok) {
      return auth.response;
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
    }

    const parsed = transferVehicleOwnershipSchema.safeParse(body);
    if (!parsed.success) {
      const flattened = parsed.error.flatten();
      const firstError =
        Object.values(flattened.fieldErrors).flat()[0] ??
        'Verifica los datos para el traspaso de titularidad.';
      return NextResponse.json(
        { error: firstError, fieldErrors: flattened.fieldErrors },
        { status: 400 }
      );
    }

    const result = await transferVehicleOwnershipForAdmin(parsed.data, auth.actor);
    if (!result.ok) {
      return NextResponse.json({ error: result.message }, { status: result.status });
    }

    return NextResponse.json({
      message: 'Titularidad del vehículo actualizada y auditada correctamente.',
      transfer: result.transfer,
    });
  } catch (err) {
    console.error('[POST /api/admin/vehiculos/traspaso]', err);
    return NextResponse.json(
      { error: 'No se pudo realizar el traspaso de titularidad.' },
      { status: 500 }
    );
  }
}
