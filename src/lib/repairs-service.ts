import {
  AtomicAdminRepairRecord,
  AtomicWorkshopConfigRecord,
  executeTransferVehicleOwnershipRpc,
  executeUpdateRepairRpc,
  executeUpsertWorkshopConfigRpc,
} from './atomic-admin-rpc';
import { AdminActor } from './auth-guards';
import { findServiceById } from './catalog';
import { checkExistingVehicleOwnership } from './ownership';
import {
  AdminUpdateRepairInput,
  CreateAppointmentInput,
  RepairStage,
  TransferVehicleOwnershipInput,
  UpdateWorkshopConfigInput,
} from './schemas';
import { createSupabaseAdminClient } from './supabase/admin';
import {
  AvailableDay,
  extractLast4Digits,
  formatBogotaTimestamp,
  formatIsoDateLabel,
  formatPlateDisplay,
  getAvailableBusinessDays,
  getSlotsTemplateForIsoDate,
  isIsoDateSunday,
  normalizePhoneCO,
  normalizePlateCompact,
} from './timezone';

export interface SlotAvailability {
  slot: string;
  available: boolean;
}

export interface DayAvailability extends AvailableDay {
  slots: SlotAvailability[];
}

export interface PublicTrackingOrder {
  reparacionId: string;
  orderCode: string;
  plate: string;
  plateCompact: string;
  vehicleModel: string;
  serviceName: string;
  intakeLabel: string;
  stage: RepairStage;
  mechanicNote: string;
  noteTimestamp: string;
  cotizacionMontoCop: number | null;
  cotizacionDetalle: string | null;
  cotizacionAprobadaAt: string | null;
}

export type AdminRepairRecord = AtomicAdminRepairRecord;
export type WorkshopConfigRecord = AtomicWorkshopConfigRecord;

interface RawRepairRow {
  id: string;
  servicio: string;
  descripcion_averia: string | null;
  fecha_cita: string;
  franja_horaria: string;
  estado: RepairStage;
  nota_mecanico: string | null;
  cotizacion_monto_cop: number | null;
  cotizacion_detalle: string | null;
  cotizacion_aprobada_at: string | null;
  created_at: string;
  updated_at: string;
  clientes:
    | { id: string; nombre: string; celular: string }
    | { id: string; nombre: string; celular: string }[]
    | null;
  vehiculos:
    | { id: string; placa: string; marca_modelo: string }
    | { id: string; placa: string; marca_modelo: string }[]
    | null;
}

function unwrapSingle<T>(value: T | T[] | null): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function logSupabaseError(context: string, error: unknown): void {
  console.error(`[Supabase][${context}]`, error);
}

function buildOrderCode(uuid: string): string {
  return `#MN-${uuid.slice(0, 4).toUpperCase()}`;
}

function toPublicTrackingOrder(
  row: RawRepairRow,
  vehiculo: { placa: string; marca_modelo: string }
): PublicTrackingOrder {
  const defaultNote =
    row.estado === 'cita_pedida'
      ? 'Tu cita quedó confirmada en nuestra agenda de Barrio Colombia. Al ingresar tu carro realizaremos la revisión inicial y publicaremos el diagnóstico aquí.'
      : 'Nuestro equipo técnico está atendiendo tu vehículo en Barrio Colombia.';

  return {
    reparacionId: row.id,
    orderCode: buildOrderCode(row.id),
    plate: formatPlateDisplay(vehiculo.placa),
    plateCompact: normalizePlateCompact(vehiculo.placa),
    vehicleModel: vehiculo.marca_modelo,
    serviceName: row.servicio,
    intakeLabel: `Cita ${formatIsoDateLabel(row.fecha_cita)} · ${row.franja_horaria}`,
    stage: row.estado,
    mechanicNote: row.nota_mecanico?.trim() || defaultNote,
    noteTimestamp: formatBogotaTimestamp(row.updated_at || row.created_at),
    cotizacionMontoCop: row.cotizacion_monto_cop,
    cotizacionDetalle: row.cotizacion_detalle,
    cotizacionAprobadaAt: row.cotizacion_aprobada_at
      ? formatBogotaTimestamp(row.cotizacion_aprobada_at)
      : null,
  };
}

function toAdminRepairRecord(row: RawRepairRow): AdminRepairRecord | null {
  const cliente = unwrapSingle(row.clientes);
  const vehiculo = unwrapSingle(row.vehiculos);
  if (!cliente || !vehiculo) return null;

  return {
    id: row.id,
    orderCode: buildOrderCode(row.id),
    servicio: row.servicio,
    descripcionAveria: row.descripcion_averia,
    fechaCita: row.fecha_cita,
    fechaCitaLabel: formatIsoDateLabel(row.fecha_cita),
    franjaHoraria: row.franja_horaria,
    estado: row.estado,
    notaMecanico: row.nota_mecanico,
    cotizacionMontoCop: row.cotizacion_monto_cop,
    cotizacionDetalle: row.cotizacion_detalle,
    cotizacionAprobadaAt: row.cotizacion_aprobada_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    cliente: {
      id: cliente.id,
      nombre: cliente.nombre,
      celular: cliente.celular,
    },
    vehiculo: {
      id: vehiculo.id,
      placaCompact: vehiculo.placa,
      placaDisplay: formatPlateDisplay(vehiculo.placa),
      marcaModelo: vehiculo.marca_modelo,
    },
  };
}

export async function getAvailabilityScheduleFromSupabase(
  specificIsoDate?: string
): Promise<DayAvailability[]> {
  const supabase = createSupabaseAdminClient();

  const targetDays: AvailableDay[] = specificIsoDate
    ? [
        {
          isoDate: specificIsoDate,
          dayName: '',
          shortDate: specificIsoDate,
          fullLabel: formatIsoDateLabel(specificIsoDate),
          isSaturday: getSlotsTemplateForIsoDate(specificIsoDate).length === 4,
        },
      ]
    : getAvailableBusinessDays(4);

  const dateKeys = targetDays.map((d) => d.isoDate);

  const { data, error } = await supabase
    .from('reparaciones')
    .select('fecha_cita, franja_horaria')
    .in('fecha_cita', dateKeys);

  if (error) {
    logSupabaseError('getAvailabilityScheduleFromSupabase', error);
    throw new Error(`Error consultando disponibilidad en Supabase: ${error.message}`);
  }

  const occupied = new Set(
    (data ?? []).map((item) => `${item.fecha_cita}__${item.franja_horaria}`)
  );

  return targetDays.map((day) => {
    if (isIsoDateSunday(day.isoDate)) {
      return { ...day, slots: [] };
    }
    const template = getSlotsTemplateForIsoDate(day.isoDate);
    return {
      ...day,
      slots: template.map((slot) => ({
        slot,
        available: !occupied.has(`${day.isoDate}__${slot}`),
      })),
    };
  });
}

export async function createAppointmentInSupabase(input: CreateAppointmentInput): Promise<
  | {
      ok: true;
      appointment: {
        reparacionId: string;
        orderCode: string;
        plate: string;
        plateCompact: string;
        vehicleModel: string;
        serviceName: string;
        servicePriceLabel: string;
        appointmentDateLabel: string;
        appointmentSlot: string;
        stage: RepairStage;
      };
    }
  | {
      ok: false;
      status: 400 | 409 | 500;
      message: string;
    }
> {
  const service = findServiceById(input.serviceId);
  if (!service) {
    return {
      ok: false,
      status: 400,
      message: 'El servicio seleccionado no existe en el catálogo.',
    };
  }

  const businessDays = getAvailableBusinessDays(4);
  const selectedDay = businessDays.find((d) => d.isoDate === input.date);
  if (!selectedDay) {
    return {
      ok: false,
      status: 400,
      message: 'La fecha seleccionada no está disponible en la agenda actual.',
    };
  }

  const allowedSlots = getSlotsTemplateForIsoDate(selectedDay.isoDate);
  if (!allowedSlots.includes(input.slot)) {
    return {
      ok: false,
      status: 400,
      message: 'La franja horaria no corresponde al horario del taller en Medellín.',
    };
  }

  const supabase = createSupabaseAdminClient();
  const normalizedPhone = normalizePhoneCO(input.customerPhone);
  const compactPlate = normalizePlateCompact(input.plate);

  // 1. Verificar disponibilidad previa del turno
  const { data: existingSlot, error: slotCheckError } = await supabase
    .from('reparaciones')
    .select('id')
    .eq('fecha_cita', selectedDay.isoDate)
    .eq('franja_horaria', input.slot)
    .maybeSingle();

  if (slotCheckError) {
    logSupabaseError('createAppointment.slotCheckError', slotCheckError);
    return {
      ok: false,
      status: 500,
      message: 'No pudimos verificar la disponibilidad del horario.',
    };
  }

  if (existingSlot) {
    return {
      ok: false,
      status: 409,
      message: 'Ese turno acaba de ser reservado. Por favor elige otra franja horaria.',
    };
  }

  // 2. Validar titularidad antes de crear/reutilizar cliente o vehículo
  const { data: existingVehicle, error: vehicleLookupError } = await supabase
    .from('vehiculos')
    .select('id, cliente_id, marca_modelo, clientes ( id, celular )')
    .eq('placa', compactPlate)
    .maybeSingle();

  if (vehicleLookupError) {
    logSupabaseError('createAppointment.vehicleLookupError', vehicleLookupError);
    return {
      ok: false,
      status: 500,
      message: 'Error al consultar el vehículo por placa.',
    };
  }

  if (existingVehicle) {
    const owner = unwrapSingle(
      existingVehicle.clientes as { id: string; celular: string } | { id: string; celular: string }[] | null
    );
    const ownership = checkExistingVehicleOwnership(owner?.celular ?? null, normalizedPhone);
    if (!ownership.allowed) {
      return {
        ok: false,
        status: ownership.status,
        message: ownership.message,
      };
    }
  }

  // 3. Crear o reutilizar cliente por celular normalizado (+57...)
  const { data: existingClient, error: clientLookupError } = await supabase
    .from('clientes')
    .select('id, nombre')
    .eq('celular', normalizedPhone)
    .maybeSingle();

  if (clientLookupError) {
    logSupabaseError('createAppointment.clientLookupError', clientLookupError);
    return {
      ok: false,
      status: 500,
      message: 'Error al consultar el registro de cliente.',
    };
  }

  let clienteId: string;
  if (existingClient) {
    clienteId = existingClient.id;
    if (existingClient.nombre !== input.customerName) {
      const { error: clientUpdateError } = await supabase
        .from('clientes')
        .update({ nombre: input.customerName })
        .eq('id', clienteId);
      if (clientUpdateError) {
        logSupabaseError('createAppointment.clientUpdateError', clientUpdateError);
      }
    }
  } else {
    const { data: insertedClient, error: clientInsertError } = await supabase
      .from('clientes')
      .insert({
        nombre: input.customerName,
        celular: normalizedPhone,
      })
      .select('id')
      .single();

    if (clientInsertError || !insertedClient) {
      logSupabaseError('createAppointment.clientInsertError', clientInsertError);
      return {
        ok: false,
        status: 500,
        message: 'No pudimos registrar los datos de contacto.',
      };
    }
    clienteId = insertedClient.id;
  }

  // 4. Usar vehículo existente del mismo titular o crear uno nuevo (nunca reasignar titularidad aquí)
  let vehiculoId: string;
  if (existingVehicle) {
    vehiculoId = existingVehicle.id;
    if (existingVehicle.marca_modelo !== input.vehicleModel) {
      const { error: vehicleUpdateError } = await supabase
        .from('vehiculos')
        .update({ marca_modelo: input.vehicleModel })
        .eq('id', vehiculoId);
      if (vehicleUpdateError) {
        logSupabaseError('createAppointment.vehicleUpdateError', vehicleUpdateError);
      }
    }
  } else {
    const { data: insertedVehicle, error: vehicleInsertError } = await supabase
      .from('vehiculos')
      .insert({
        cliente_id: clienteId,
        placa: compactPlate,
        marca_modelo: input.vehicleModel,
      })
      .select('id')
      .single();

    if (vehicleInsertError || !insertedVehicle) {
      logSupabaseError('createAppointment.vehicleInsertError', vehicleInsertError);
      return {
        ok: false,
        status: 500,
        message: 'No pudimos registrar los datos del vehículo.',
      };
    }
    vehiculoId = insertedVehicle.id;
  }

  // 5. Crear reparación en estado cita_pedida
  const { data: insertedRepair, error: repairInsertError } = await supabase
    .from('reparaciones')
    .insert({
      vehiculo_id: vehiculoId,
      cliente_id: clienteId,
      servicio: service.name,
      descripcion_averia: input.issueNotes ? input.issueNotes : null,
      fecha_cita: selectedDay.isoDate,
      franja_horaria: input.slot,
      estado: 'cita_pedida',
    })
    .select('id, estado')
    .single();

  if (repairInsertError || !insertedRepair) {
    logSupabaseError('createAppointment.repairInsertError', repairInsertError);
    if (repairInsertError?.code === '23505') {
      return {
        ok: false,
        status: 409,
        message: 'Ese turno acaba de ser reservado. Por favor elige otra franja horaria.',
      };
    }
    return {
      ok: false,
      status: 500,
      message: 'No pudimos guardar la cita en la base de datos.',
    };
  }

  return {
    ok: true,
    appointment: {
      reparacionId: insertedRepair.id,
      orderCode: buildOrderCode(insertedRepair.id),
      plate: formatPlateDisplay(compactPlate),
      plateCompact: compactPlate,
      vehicleModel: input.vehicleModel,
      serviceName: service.name,
      servicePriceLabel: service.priceLabel,
      appointmentDateLabel: selectedDay.fullLabel,
      appointmentSlot: input.slot,
      stage: insertedRepair.estado as RepairStage,
    },
  };
}

export async function findLatestRepairForTracking(
  plate: string,
  last4Digits: string
): Promise<PublicTrackingOrder | null> {
  const supabase = createSupabaseAdminClient();
  const compactPlate = normalizePlateCompact(plate);

  const { data: vehiculo, error: vehicleError } = await supabase
    .from('vehiculos')
    .select('id, placa, marca_modelo')
    .eq('placa', compactPlate)
    .maybeSingle();

  if (vehicleError) {
    logSupabaseError('findLatestRepairForTracking.vehicleError', vehicleError);
    throw new Error(`Error al buscar vehículo: ${vehicleError.message}`);
  }

  if (!vehiculo) {
    return null;
  }

  const { data: repairs, error: repairsError } = await supabase
    .from('reparaciones')
    .select(
      `
      id,
      servicio,
      descripcion_averia,
      fecha_cita,
      franja_horaria,
      estado,
      nota_mecanico,
      cotizacion_monto_cop,
      cotizacion_detalle,
      cotizacion_aprobada_at,
      created_at,
      updated_at,
      clientes ( id, nombre, celular ),
      vehiculos ( id, placa, marca_modelo )
    `
    )
    .eq('vehiculo_id', vehiculo.id)
    .order('created_at', { ascending: false })
    .limit(5);

  if (repairsError) {
    logSupabaseError('findLatestRepairForTracking.repairsError', repairsError);
    throw new Error(`Error al consultar reparaciones: ${repairsError.message}`);
  }

  const matchingRepair = (repairs ?? []).find((row) => {
    const cliente = unwrapSingle(row.clientes);
    return cliente ? extractLast4Digits(cliente.celular) === last4Digits : false;
  });

  if (!matchingRepair) {
    return null;
  }

  return toPublicTrackingOrder(matchingRepair as RawRepairRow, vehiculo);
}

export async function approveRepairQuoteInSupabase(params: {
  reparacionId: string;
  plate: string;
  last4Digits: string;
}): Promise<
  | { ok: true; order: PublicTrackingOrder }
  | { ok: false; status: 404 | 409 | 500; message: string }
> {
  const supabase = createSupabaseAdminClient();
  const compactPlate = normalizePlateCompact(params.plate);

  const { data: repair, error: fetchError } = await supabase
    .from('reparaciones')
    .select(
      `
      id,
      servicio,
      descripcion_averia,
      fecha_cita,
      franja_horaria,
      estado,
      nota_mecanico,
      cotizacion_monto_cop,
      cotizacion_detalle,
      cotizacion_aprobada_at,
      created_at,
      updated_at,
      clientes ( id, nombre, celular ),
      vehiculos ( id, placa, marca_modelo )
    `
    )
    .eq('id', params.reparacionId)
    .maybeSingle();

  if (fetchError) {
    logSupabaseError('approveRepairQuote.fetchError', fetchError);
    return {
      ok: false,
      status: 500,
      message: 'Error al verificar la orden en el servidor.',
    };
  }

  if (!repair) {
    return {
      ok: false,
      status: 404,
      message: 'No encontramos esa orden de reparación.',
    };
  }

  const vehiculo = unwrapSingle(repair.vehiculos);
  const cliente = unwrapSingle(repair.clientes);

  if (
    !vehiculo ||
    !cliente ||
    vehiculo.placa !== compactPlate ||
    extractLast4Digits(cliente.celular) !== params.last4Digits
  ) {
    return {
      ok: false,
      status: 404,
      message: 'No encontramos una orden activa que coincida con esa placa y celular.',
    };
  }

  if (repair.estado !== 'cotizacion_lista') {
    return {
      ok: false,
      status: 409,
      message:
        repair.estado === 'en_reparacion' ||
        repair.estado === 'listo_para_recoger' ||
        repair.estado === 'entregado'
          ? 'Esta cotización ya fue aprobada previamente.'
          : 'La orden aún no tiene una cotización pendiente por aprobar.',
    };
  }

  const nowIso = new Date().toISOString();
  const { data: updated, error: updateError } = await supabase
    .from('reparaciones')
    .update({
      estado: 'en_reparacion',
      cotizacion_aprobada_at: nowIso,
    })
    .eq('id', params.reparacionId)
    .eq('estado', 'cotizacion_lista')
    .select(
      `
      id,
      servicio,
      descripcion_averia,
      fecha_cita,
      franja_horaria,
      estado,
      nota_mecanico,
      cotizacion_monto_cop,
      cotizacion_detalle,
      cotizacion_aprobada_at,
      created_at,
      updated_at,
      clientes ( id, nombre, celular ),
      vehiculos ( id, placa, marca_modelo )
    `
    )
    .maybeSingle();

  if (updateError) {
    logSupabaseError('approveRepairQuote.updateError', updateError);
    return {
      ok: false,
      status: 500,
      message: 'No pudimos registrar la aprobación de la cotización.',
    };
  }

  if (!updated) {
    return {
      ok: false,
      status: 409,
      message: 'La orden cambió de estado recientemente. Recarga para ver el estado actual.',
    };
  }

  return {
    ok: true,
    order: toPublicTrackingOrder(updated as RawRepairRow, vehiculo),
  };
}

export async function listAllRepairsForAdmin(): Promise<AdminRepairRecord[]> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from('reparaciones')
    .select(
      `
      id,
      servicio,
      descripcion_averia,
      fecha_cita,
      franja_horaria,
      estado,
      nota_mecanico,
      cotizacion_monto_cop,
      cotizacion_detalle,
      cotizacion_aprobada_at,
      created_at,
      updated_at,
      clientes ( id, nombre, celular ),
      vehiculos ( id, placa, marca_modelo )
    `
    )
    .order('fecha_cita', { ascending: true })
    .order('franja_horaria', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    logSupabaseError('listAllRepairsForAdmin', error);
    throw new Error(`Error cargando reparaciones: ${error.message}`);
  }

  return (data ?? [])
    .map((row) => toAdminRepairRecord(row as RawRepairRow))
    .filter((item): item is AdminRepairRecord => item !== null);
}

export async function updateRepairForAdmin(
  reparacionId: string,
  input: AdminUpdateRepairInput,
  actor: AdminActor
) {
  const supabase = createSupabaseAdminClient();
  return executeUpdateRepairRpc(
    (fnName, params) => supabase.rpc(fnName, params),
    reparacionId,
    input,
    actor
  );
}

/**
 * Traspaso explícito y atómico de titularidad de un vehículo (solo admin).
 * Se ejecuta dentro de una única transacción PostgreSQL junto con audit_logs.
 */
export async function transferVehicleOwnershipForAdmin(
  input: TransferVehicleOwnershipInput,
  actor: AdminActor
) {
  const supabase = createSupabaseAdminClient();
  return executeTransferVehicleOwnershipRpc(
    (fnName, params) => supabase.rpc(fnName, params),
    input,
    actor
  );
}

export async function listWorkshopConfigForAdmin(): Promise<WorkshopConfigRecord[]> {
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from('configuracion_taller')
    .select('id, clave, valor, descripcion, updated_at')
    .order('clave', { ascending: true });

  if (error) {
    logSupabaseError('listWorkshopConfigForAdmin', error);
    throw new Error(`Error al consultar configuracion_taller: ${error.message}`);
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    clave: row.clave,
    valor: (row.valor ?? {}) as Record<string, unknown>,
    descripcion: row.descripcion ?? null,
    updatedAt: row.updated_at,
  }));
}

export async function upsertWorkshopConfigForAdmin(
  input: UpdateWorkshopConfigInput,
  actor: AdminActor
) {
  const supabase = createSupabaseAdminClient();
  return executeUpsertWorkshopConfigRpc(
    (fnName, params) => supabase.rpc(fnName, params),
    input,
    actor
  );
}
