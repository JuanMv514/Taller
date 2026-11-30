import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { SERVICES_CATALOG, WORKSHOP_INFO } from '@/lib/catalog';
import { chatRequestSchema } from '@/lib/schemas';

export const dynamic = 'force-dynamic';

const CATALOG_PROMPT = SERVICES_CATALOG.map(
  (s) => `- ${s.name}: ${s.priceLabel} (${s.fullDescription})`
).join('\n');

const WORKSHOP_SYSTEM_PROMPT = `Eres el asistente virtual oficial de ${WORKSHOP_INFO.name}, un taller mecánico honesto y técnico ubicado en ${WORKSHOP_INFO.address}.

Datos reales del taller:
- Nombre: ${WORKSHOP_INFO.name}
- Dirección: ${WORKSHOP_INFO.address} (cerca a Av. Regional, Metro Exposiciones y Av. Las Vegas; fácil ingreso y bahía cubierta).
- Celular y WhatsApp: ${WORKSHOP_INFO.phoneDisplay}
- Horario de atención: ${WORKSHOP_INFO.weekdayHours} | ${WORKSHOP_INFO.saturdayHours} (zona horaria Medellín / America/Bogota).

Servicios frecuentes y precios referenciales en pesos colombianos ($ COP):
${CATALOG_PROMPT}

Cómo funcionan nuestras herramientas web:
1. "Agendar cita" (/agendar-cita): El cliente elige el servicio o describe la falla, escoge día y franja horaria disponible en Medellín, y deja sus datos (nombre, celular +57, placa formato ABC 123, marca y modelo).
2. "Seguir mi carro" (/seguir-mi-carro): El cliente ingresa su placa y los últimos 4 dígitos de su celular para ver en qué etapa va su carro (Cita pedida, En diagnóstico, Cotización lista, En reparación, Listo para recoger), leer la nota del mecánico y aprobar la cotización en COP con un clic antes de que iniciemos trabajos adicionales.

Reglas estrictas de respuesta:
- Usa vocabulario natural de Medellín, Colombia: carro, placa, celular, revisión pre-técnico-mecánica, cotización, pesos colombianos ($ COP).
- Sé directo, honesto, cercano y claro. Responde en español en máximo 3 a 5 frases cortas o viñetas concretas.
- NUNCA inventes precios definitivos ni des diagnósticos mecánicos concluyentes por chat; aclara que los valores son "desde" referenciales y que en el taller entregamos cotización exacta en COP antes de tocar nada.
- Si preguntan por un servicio o falla fuera de la lista, recomienda agendar un "Escáner y diagnóstico electrónico" (desde $90.000 COP, abonable si repara en el taller) o escribir/llamar al ${WORKSHOP_INFO.phoneDisplay}.`;

function inferSuggestedAction(
  userMessage: string,
  assistantReply: string
): { label: string; href: string } | undefined {
  const combined = `${userMessage} ${assistantReply}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (
    combined.includes('seguir') ||
    combined.includes('estado') ||
    combined.includes('aprobar') ||
    combined.includes('etapa')
  ) {
    return { label: 'Ir a Seguir mi carro', href: '/seguir-mi-carro' };
  }

  if (
    combined.includes('cita') ||
    combined.includes('agendar') ||
    combined.includes('turno') ||
    combined.includes('pre-tecnico') ||
    combined.includes('aceite') ||
    combined.includes('freno') ||
    combined.includes('aire') ||
    combined.includes('escaner')
  ) {
    return { label: 'Agendar cita', href: '/agendar-cita' };
  }

  return undefined;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Mensaje inválido.' }, { status: 400 });
    }

    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success) {
      const firstError =
        parsed.error.flatten().fieldErrors.message?.[0] ??
        'Escribe tu pregunta para continuar.';
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Falta configurar GEMINI_API_KEY en el servidor.' },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: 'v1beta' },
    });

    const historyContents = (parsed.data.history ?? []).slice(-8).map((item) => ({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: item.content }],
    }));

    // Evitamos duplicar el último mensaje del usuario si el cliente ya lo incluyó en history
    const lastHistory = historyContents[historyContents.length - 1];
    const contents =
      lastHistory?.role === 'user' && lastHistory.parts[0]?.text === parsed.data.message
        ? historyContents
        : [
            ...historyContents,
            { role: 'user', parts: [{ text: parsed.data.message }] },
          ];

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
      contents,
      config: {
        systemInstruction: WORKSHOP_SYSTEM_PROMPT,
        temperature: 0.4,
        maxOutputTokens: 350,
      },
    });

    const replyText = response.text?.trim();
    if (!replyText) {
      return NextResponse.json(
        {
          error:
            'El asistente no pudo generar una respuesta en este momento. Llámanos al +57 300 123 4567.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      reply: replyText,
      suggestedAction: inferSuggestedAction(parsed.data.message, replyText),
    });
  } catch (err) {
    console.error('[POST /api/chat]', err);
    return NextResponse.json(
      {
        error:
          'El asistente no está disponible en este momento. Llámanos o escríbenos al +57 300 123 4567.',
      },
      { status: 502 }
    );
  }
}
