import { AdminActor } from './auth-guards';
import {
  AdminUpdateRepairInput,
  RepairStage,
  TransferVehicleOwnershipInput,
  UpdateWorkshopConfigInput,
} from './schemas';
import {
  formatIsoDateLabel,
  formatPlateDisplay,
  normalizePhoneCO,
  normalizePlateCompact,
} from './timezone';

export interface RpcErrorLike {
  code?: string;
  message: string;
  details?: string | null;
  hint?: string | null;
}

export interface RpcResponse<T = unknown> {
  data: T | null;
  error: RpcErrorLike | null;
}

export type RpcCaller = (
  fnName: string,
  params: Record<string, unknown>
) => PromiseLike<RpcResponse<unknown>>;

export interface AtomicAdminRepairRecord {
  id: string;
  orderCode: string;
  servicio: string;
  descripcionAveria: string | null;
  fechaCita: string;
  fechaCitaLabel: string;
  franjaHoraria: string;
  estado: RepairStage;
  notaMecanico: string | null;
  cotizacionMontoCop: number | null;
  cotizacionDetalle: string | null;
  cotizacionAprobadaAt: string | null;
  createdAt: string;
  updatedAt: string;
  cliente: {
    id: string;
    nombre: string;
    celular: string;
  };
  vehiculo: {
    id: string;
    placaCompact: string;
    placaDisplay: string;
    marcaModelo: string;
  };
}

export interface AtomicWorkshopConfigRecord {
  id: string;
  clave: string;
  valor: Record<string, unknown>;
  descripcion: string | null;
  updatedAt: string;
}

interface RpcRepairPayload {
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
  clientes: { id: string; nombre: string; celular: string };
  vehiculos: { id: string; placa: string; marca_modelo: string };
}

interface RpcTransferPayload {
  vehiculo_id: string;
  placa: string;
  nuevo_titular: {
    id: string;
    nombre: string;
    celular: string;
  };
}

interface RpcConfigPayload {
  id: string;
  clave: string;
  valor: Record<string, unknown>;
  descripcion: string | null;
  updated_at: string;
}

function stripMessagePrefix(message: string): string {
  return message.replace(/^(FORBIDDEN|NOT_FOUND|CONFLICT|VALIDATION|INTERNAL):\s*/i, '');
}

function mapRpcFailure(
  context: string,
  error: RpcErrorLike,
  fallbackMessage: string
): { ok: false; status: 400 | 403 | 404 | 409 | 500; message: string } {
  console.error(`[Supabase][${context}]`, error);
  const rawMessage = error.message || fallbackMessage;

  if (error.code === '42501' || rawMessage.startsWith('FORBIDDEN:')) {
    return {
      ok: false,
      status: 403,
      message: stripMessagePrefix(rawMessage),
    };
  }
  if (error.code === 'P0002' || rawMessage.startsWith('NOT_FOUND:')) {
    return {
      ok: false,
      status: 404,
      message: stripMessagePrefix(rawMessage),
    };
  }
  if (error.code === '23505' || rawMessage.startsWith('CONFLICT:')) {
    return {
      ok: false,
      status: 409,
      message: stripMessagePrefix(rawMessage),
    };
  }
  if (error.code === '22023' || rawMessage.startsWith('VALIDATION:')) {
    return {
      ok: false,
      status: 400,
      message: stripMessagePrefix(rawMessage),
    };
  }

  return {
    ok: false,
    status: 500,
    message: `${fallbackMessage} (${stripMessagePrefix(rawMessage)})`,
  };
}

export async function executeUpdateRepairRpc(
  callRpc: RpcCaller,
  reparacionId: string,
  input: AdminUpdateRepairInput,
  actor: AdminActor
): Promise<
  | { ok: true; repair: AtomicAdminRepairRecord }
  | { ok: false; status: 400 | 403 | 404 | 409 | 500; message: string }
> {
  const { data, error } = await callRpc('rpc_admin_update_repair', {
    p_reparacion_id: reparacionId,
    p_actor_user_id: actor.userId,
    p_has_estado: input.estado !== undefined,
    p_estado: input.estado ?? null,
    p_has_nota_mecanico: input.nota_mecanico !== undefined,
    p_nota_mecanico: input.nota_mecanico ?? null,
    p_has_cotizacion_monto_cop: input.cotizacion_monto_cop !== undefined,
    p_cotizacion_monto_cop: input.cotizacion_monto_cop ?? null,
    p_has_cotizacion_detalle: input.cotizacion_detalle !== undefined,
    p_cotizacion_detalle: input.cotizacion_detalle ?? null,
    p_motivo: input.motivo ?? null,
  });

  if (error) {
    return mapRpcFailure('rpc_admin_update_repair', error, 'No se pudo actualizar la orden');
  }

  if (!data || typeof data !== 'object') {
    return {
      ok: false,
      status: 500,
      message: 'La RPC de actualización de reparación no devolvió datos.',
    };
  }

  const row = data as RpcRepairPayload;
  if (!row.clientes || !row.vehiculos) {
    return {
      ok: false,
      status: 500,
      message: 'Respuesta incompleta de cliente y vehículo al actualizar la orden.',
    };
  }

  return {
    ok: true,
    repair: {
      id: row.id,
      orderCode: `#MN-${row.id.slice(0, 4).toUpperCase()}`,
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
        id: row.clientes.id,
        nombre: row.clientes.nombre,
        celular: row.clientes.celular,
      },
      vehiculo: {
        id: row.vehiculos.id,
        placaCompact: row.vehiculos.placa,
        placaDisplay: formatPlateDisplay(row.vehiculos.placa),
        marcaModelo: row.vehiculos.marca_modelo,
      },
    },
  };
}

export async function executeTransferVehicleOwnershipRpc(
  callRpc: RpcCaller,
  input: TransferVehicleOwnershipInput,
  actor: AdminActor
): Promise<
  | {
      ok: true;
      transfer: {
        vehiculoId: string;
        placa: string;
        nuevoTitular: { id: string; nombre: string; celular: string };
      };
    }
  | { ok: false; status: 400 | 403 | 404 | 409 | 500; message: string }
> {
  const { data, error } = await callRpc('rpc_admin_transfer_vehicle_ownership', {
    p_placa: normalizePlateCompact(input.placa),
    p_nuevo_nombre: input.nuevoNombre.trim(),
    p_nuevo_celular: normalizePhoneCO(input.nuevoCelular),
    p_motivo: input.motivo.trim(),
    p_actor_user_id: actor.userId,
  });

  if (error) {
    return mapRpcFailure(
      'rpc_admin_transfer_vehicle_ownership',
      error,
      'No se pudo completar el traspaso de titularidad'
    );
  }

  if (!data || typeof data !== 'object') {
    return {
      ok: false,
      status: 500,
      message: 'La RPC de traspaso de titularidad no devolvió datos.',
    };
  }

  const payload = data as RpcTransferPayload;
  return {
    ok: true,
    transfer: {
      vehiculoId: payload.vehiculo_id,
      placa: formatPlateDisplay(payload.placa),
      nuevoTitular: payload.nuevo_titular,
    },
  };
}

export async function executeUpsertWorkshopConfigRpc(
  callRpc: RpcCaller,
  input: UpdateWorkshopConfigInput,
  actor: AdminActor
): Promise<
  | { ok: true; config: AtomicWorkshopConfigRecord }
  | { ok: false; status: 400 | 403 | 404 | 409 | 500; message: string }
> {
  const { data, error } = await callRpc('rpc_admin_upsert_workshop_config', {
    p_clave: input.clave,
    p_valor: input.valor,
    p_has_descripcion: input.descripcion !== undefined,
    p_descripcion: input.descripcion ?? null,
    p_motivo: input.motivo ?? null,
    p_actor_user_id: actor.userId,
  });

  if (error) {
    return mapRpcFailure(
      'rpc_admin_upsert_workshop_config',
      error,
      'No pudimos guardar la configuración del taller'
    );
  }

  if (!data || typeof data !== 'object') {
    return {
      ok: false,
      status: 500,
      message: 'La RPC de configuración no devolvió datos.',
    };
  }

  const payload = data as RpcConfigPayload;
  return {
    ok: true,
    config: {
      id: payload.id,
      clave: payload.clave,
      valor: payload.valor ?? {},
      descripcion: payload.descripcion ?? null,
      updatedAt: payload.updated_at,
    },
  };
}
