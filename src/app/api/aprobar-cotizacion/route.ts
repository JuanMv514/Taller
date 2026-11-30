import { NextRequest, NextResponse } from 'next/server';
import { approveRepairQuoteInSupabase } from '@/lib/repairs-service';
import { approveQuoteSchema } from '@/lib/schemas';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Cuerpo de solicitud inválido.' },
        { status: 400 }
      );
    }

    const parsed = approveQuoteSchema.safeParse(body);
    if (!parsed.success) {
      const flattened = parsed.error.flatten();
      const firstError =
        Object.values(flattened.fieldErrors).flat()[0] ??
        'Datos inválidos para aprobar la cotización.';
      return NextResponse.json(
        { error: firstError, fieldErrors: flattened.fieldErrors },
        { status: 400 }
      );
    }

    const result = await approveRepairQuoteInSupabase(parsed.data);
    if (!result.ok) {
      return NextResponse.json({ error: result.message }, { status: result.status });
    }

    return NextResponse.json({
      message: 'Cotización aprobada. Tu vehículo pasó a reparación.',
      order: result.order,
    });
  } catch (err) {
    console.error('[POST /api/aprobar-cotizacion]', err);
    return NextResponse.json(
      { error: 'No pudimos procesar la aprobación en este momento.' },
      { status: 500 }
    );
  }
}
