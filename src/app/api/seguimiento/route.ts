import { NextRequest, NextResponse } from 'next/server';
import { findLatestRepairForTracking } from '@/lib/repairs-service';
import { trackingLookupSchema } from '@/lib/schemas';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Solicitud inválida. Envía placa y últimos 4 dígitos del celular.' },
        { status: 400 }
      );
    }

    const parsed = trackingLookupSchema.safeParse(body);
    if (!parsed.success) {
      const flattened = parsed.error.flatten();
      const firstError =
        Object.values(flattened.fieldErrors).flat()[0] ??
        'Verifica la placa y los últimos 4 dígitos del celular.';
      return NextResponse.json(
        {
          error: firstError,
          fieldErrors: flattened.fieldErrors,
        },
        { status: 400 }
      );
    }

    const order = await findLatestRepairForTracking(
      parsed.data.plate,
      parsed.data.last4Digits
    );

    if (!order) {
      return NextResponse.json(
        {
          error:
            'No encontramos un vehículo activo con esa placa y esos últimos 4 dígitos. Verifica los datos o llámanos al +57 300 123 4567.',
        },
        { status: 404 }
      );
    }

    return NextResponse.json({ order });
  } catch (err) {
    console.error('[POST /api/seguimiento]', err);
    return NextResponse.json(
      { error: 'Ocurrió un error al consultar el estado del vehículo.' },
      { status: 500 }
    );
  }
}
