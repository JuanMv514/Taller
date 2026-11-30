import { z } from 'zod';
import { normalizePhoneCO, normalizePlateCompact } from './timezone';

export const REPAIR_STAGES = [
  'cita_pedida',
  'en_diagnostico',
  'cotizacion_lista',
  'en_reparacion',
  'listo_para_recoger',
  'entregado',
] as const;

export type RepairStage = (typeof REPAIR_STAGES)[number];

export const CUSTOMER_VISIBLE_STAGES = [
  'cita_pedida',
  'en_diagnostico',
  'cotizacion_lista',
  'en_reparacion',
  'listo_para_recoger',
] as const;

export const STAGE_LABELS: Record<
  RepairStage,
  { step: number; shortLabel: string; badgeLabel: string; adminLabel: string }
> = {
  cita_pedida: {
    step: 1,
    shortLabel: 'Cita pedida',
    badgeLabel: 'Cita pedida',
    adminLabel: 'Cita pedida',
  },
  en_diagnostico: {
    step: 2,
    shortLabel: 'En diagnóstico',
    badgeLabel: 'En diagnóstico',
    adminLabel: 'En diagnóstico',
  },
  cotizacion_lista: {
    step: 3,
    shortLabel: 'Cotización lista',
    badgeLabel: 'Cotización lista',
    adminLabel: 'Cotización lista',
  },
  en_reparacion: {
    step: 4,
    shortLabel: 'En reparación',
    badgeLabel: 'En reparación',
    adminLabel: 'En reparación',
  },
  listo_para_recoger: {
    step: 5,
    shortLabel: 'Listo para recoger',
    badgeLabel: 'Listo para recoger',
    adminLabel: 'Listo para recoger',
  },
  entregado: {
    step: 5,
    shortLabel: 'Entregado',
    badgeLabel: 'Entregado',
    adminLabel: 'Entregado',
  },
};

export const plateSchema = z
  .string()
  .trim()
  .transform((val) => normalizePlateCompact(val))
  .refine((val) => /^[A-Z]{3}\d{3}$/.test(val), {
    message: 'Ingresa una placa válida de Colombia (formato ABC 123).',
  });

export const phoneCoSchema = z
  .string()
  .trim()
  .transform((val) => normalizePhoneCO(val))
  .refine((val) => /^\+573\d{9}$/.test(val), {
    message: 'Ingresa un celular colombiano válido de 10 dígitos (ej. +57 300 123 4567).',
  });

export const last4Schema = z
  .string()
  .trim()
  .regex(/^\d{4}$/, 'Ingresa exactamente los últimos 4 dígitos de tu celular.');

export const createAppointmentSchema = z.object({
  serviceId: z.string().trim().min(1, 'Selecciona un servicio.'),
  issueNotes: z
    .string()
    .trim()
    .max(500, 'Máximo 500 caracteres en la descripción.')
    .optional()
    .default(''),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Selecciona una fecha válida.'),
  slot: z.string().trim().min(1, 'Selecciona una franja horaria.'),
  customerName: z
    .string()
    .trim()
    .min(3, 'Ingresa tu nombre completo (mínimo 3 caracteres).')
    .max(80, 'El nombre no puede superar 80 caracteres.'),
  customerPhone: phoneCoSchema,
  plate: plateSchema,
  vehicleModel: z
    .string()
    .trim()
    .min(2, 'Ingresa la marca y modelo de tu carro.')
    .max(80, 'La marca y modelo no puede superar 80 caracteres.'),
  acceptedPolicy: z.literal(true, {
    errorMap: () => ({
      message: 'Debes aceptar la política de tratamiento de datos para continuar.',
    }),
  }),
});

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;

export const trackingLookupSchema = z.object({
  plate: plateSchema,
  last4Digits: last4Schema,
});

export type TrackingLookupInput = z.infer<typeof trackingLookupSchema>;

export const approveQuoteSchema = z.object({
  reparacionId: z.string().uuid('Identificador de reparación inválido.'),
  plate: plateSchema,
  last4Digits: last4Schema,
});

export type ApproveQuoteInput = z.infer<typeof approveQuoteSchema>;

export const adminUpdateRepairSchema = z.object({
  estado: z.enum(REPAIR_STAGES).optional(),
  nota_mecanico: z
    .string()
    .trim()
    .max(1500, 'La nota no puede superar 1.500 caracteres.')
    .nullable()
    .optional(),
  cotizacion_monto_cop: z
    .number()
    .int('El valor debe ser un número entero en COP.')
    .min(0, 'El valor no puede ser negativo.')
    .max(500000000, 'Valor fuera de rango.')
    .nullable()
    .optional(),
  cotizacion_detalle: z
    .string()
    .trim()
    .max(2000, 'El detalle no puede superar 2.000 caracteres.')
    .nullable()
    .optional(),
  motivo: z
    .string()
    .trim()
    .max(500, 'El motivo no puede superar 500 caracteres.')
    .optional(),
});

export type AdminUpdateRepairInput = z.infer<typeof adminUpdateRepairSchema>;

export const transferVehicleOwnershipSchema = z.object({
  placa: plateSchema,
  nuevoNombre: z
    .string()
    .trim()
    .min(3, 'Ingresa el nombre completo del nuevo titular (mínimo 3 caracteres).')
    .max(80, 'El nombre no puede superar 80 caracteres.'),
  nuevoCelular: phoneCoSchema,
  motivo: z
    .string()
    .trim()
    .min(5, 'El motivo del traspaso es obligatorio (mínimo 5 caracteres).')
    .max(500, 'El motivo no puede superar 500 caracteres.'),
});

export type TransferVehicleOwnershipInput = z.infer<typeof transferVehicleOwnershipSchema>;

export const updateWorkshopConfigSchema = z.object({
  clave: z
    .string()
    .trim()
    .min(2, 'Clave de configuración inválida.')
    .max(60)
    .regex(/^[a-z0-9_]+$/, 'Usa solo minúsculas, números y guion bajo.'),
  valor: z.record(z.unknown()),
  descripcion: z.string().trim().max(250).optional(),
  motivo: z.string().trim().max(500).optional(),
});

export type UpdateWorkshopConfigInput = z.infer<typeof updateWorkshopConfigSchema>;

export const chatRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Escribe una pregunta para el taller.')
    .max(500, 'El mensaje no puede superar 500 caracteres.'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      })
    )
    .max(12)
    .optional(),
});

export type ChatRequestInput = z.infer<typeof chatRequestSchema>;
