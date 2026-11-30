import { NextRequest, NextResponse } from 'next/server';
import {
  createAppointmentInSupabase,
  getAvailabilityScheduleFromSupabase,
} from '@/lib/repairs-service';
import { createAppointmentSchema } from '@/lib/schemas';
import { BOGOTA_TIMEZONE } from '@/lib/timezone';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const fechaParam = request.nextUrl.searchParams.get('fecha');

    if (fechaParam) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaParam)) {
        return NextResponse.json(
          { error: 'El parámetro fecha debe tener formato YYYY-MM-DD.' },
          { status: 400 }
        );
      }
      const days = await getAvailabilityScheduleFromSupabase(fechaParam);
      return NextResponse.json({ timezone: BOGOTA_TIMEZONE, day: days[0] });
    }

    const days = await getAvailabilityScheduleFromSupabase();
    return NextResponse.json({
      timezone: BOGOTA_TIMEZONE,
      days,
    });
  } catch (err) {
    console.error('[GET /api/citas]', err);
    return NextResponse.json(
      { error: 'Error al consultar la disponibilidad de horarios en Supabase.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'El cuerpo de la solicitud debe ser JSON válido.' },
        { status: 400 }
      );
    }

    const parsed = createAppointmentSchema.safeParse(body);
    if (!parsed.success) {
      const flattened = parsed.error.flatten();
      const firstError =
        Object.values(flattened.fieldErrors).flat()[0] ??
        'Revisa los datos ingresados e inténtalo de nuevo.';
      return NextResponse.json(
        {
          error: firstError,
          fieldErrors: flattened.fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await createAppointmentInSupabase(parsed.data);
    if (!result.ok) {
      return NextResponse.json({ error: result.message }, { status: result.status });
    }

    return NextResponse.json(
      {
        message: 'Cita agendada correctamente.',
        appointment: result.appointment,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[POST /api/citas]', err);
    return NextResponse.json(
      { error: 'No pudimos registrar la cita en este momento. Intenta nuevamente.' },
      { status: 500 }
    );
  }
}
