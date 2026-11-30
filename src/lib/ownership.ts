import { normalizePhoneCO } from './timezone';

/**
 * Verifica si una placa ya registrada pertenece al mismo titular (mismo celular normalizado).
 * Si pertenece a otro celular, bloquea la operación con 409 Conflict sin reasignar titularidad.
 */
export function checkExistingVehicleOwnership(
  existingOwnerPhone: string | null,
  incomingNormalizedPhone: string
): { allowed: true } | { allowed: false; status: 409; message: string } {
  if (!existingOwnerPhone) {
    return {
      allowed: false,
      status: 409,
      message:
        'Esta placa ya existe registrada bajo otro titular. Por seguridad, solicita un traspaso de titularidad directamente en el taller.',
    };
  }

  const existingNormalized = normalizePhoneCO(existingOwnerPhone);
  const incomingNormalized = normalizePhoneCO(incomingNormalizedPhone);

  if (existingNormalized !== incomingNormalized) {
    return {
      allowed: false,
      status: 409,
      message:
        'Esta placa ya está registrada bajo otro número de celular. Por seguridad no reasignamos vehículos en línea; solicita un traspaso de titularidad en el taller.',
    };
  }

  return { allowed: true };
}
