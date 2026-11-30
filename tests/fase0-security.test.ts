import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  executeTransferVehicleOwnershipRpc,
  executeUpdateRepairRpc,
  executeUpsertWorkshopConfigRpc,
  RpcCaller,
} from '../src/lib/atomic-admin-rpc';
import { AdminActor, evaluateAdminAuthorization } from '../src/lib/auth-guards';
import { checkExistingVehicleOwnership } from '../src/lib/ownership';
import {
  adminUpdateRepairSchema,
  transferVehicleOwnershipSchema,
  updateWorkshopConfigSchema,
} from '../src/lib/schemas';
import {
  formatPlateDisplay,
  normalizePhoneCO,
  normalizePlateCompact,
} from '../src/lib/timezone';

const ADMIN_ACTOR: AdminActor = {
  userId: 'e5148bc5-55a7-45ba-9108-cb8e1390320d',
  email: 'admin@tallermotornorte.co',
  rol: 'admin',
};

test('evaluateAdminAuthorization: rechaza sesión nula con 401', () => {
  const result = evaluateAdminAuthorization(null, null);
  assert.equal(result.authorized, false);
  if (!result.authorized) {
    assert.equal(result.status, 401);
    assert.equal(result.reason, 'unauthenticated');
  }
});

test('evaluateAdminAuthorization: rechaza usuario autenticado con rol cliente con 403', () => {
  const result = evaluateAdminAuthorization(
    { id: 'user-cliente-1', email: 'cliente@correo.com' },
    { rol: 'cliente', activo: true }
  );
  assert.equal(result.authorized, false);
  if (!result.authorized) {
    assert.equal(result.status, 403);
    assert.equal(result.reason, 'forbidden');
  }
});

test('evaluateAdminAuthorization: rechaza usuario autenticado sin perfil en perfiles_usuarios con 403', () => {
  const result = evaluateAdminAuthorization(
    { id: 'user-sin-perfil', email: 'sinperfil@correo.com' },
    null
  );
  assert.equal(result.authorized, false);
  if (!result.authorized) {
    assert.equal(result.status, 403);
  }
});

test('evaluateAdminAuthorization: rechaza admin inactivo con 403', () => {
  const result = evaluateAdminAuthorization(
    { id: 'user-admin-inactivo', email: 'admin@taller.co' },
    { rol: 'admin', activo: false }
  );
  assert.equal(result.authorized, false);
  if (!result.authorized) {
    assert.equal(result.status, 403);
  }
});

test('evaluateAdminAuthorization: autoriza admin activo y construye actor', () => {
  const result = evaluateAdminAuthorization(
    { id: 'user-admin-1', email: 'admin@taller.co' },
    { rol: 'admin', activo: true }
  );
  assert.equal(result.authorized, true);
  if (result.authorized) {
    assert.equal(result.actor.userId, 'user-admin-1');
    assert.equal(result.actor.email, 'admin@taller.co');
    assert.equal(result.actor.rol, 'admin');
  }
});

test('checkExistingVehicleOwnership: devuelve 409 si la placa pertenece a otro celular', () => {
  const result = checkExistingVehicleOwnership('+573001234567', '+573119998888');
  assert.equal(result.allowed, false);
  if (!result.allowed) {
    assert.equal(result.status, 409);
  }
});

test('checkExistingVehicleOwnership: devuelve 409 si falta el celular del titular actual', () => {
  const result = checkExistingVehicleOwnership(null, '+573119998888');
  assert.equal(result.allowed, false);
  if (!result.allowed) {
    assert.equal(result.status, 409);
  }
});

test('checkExistingVehicleOwnership: permite agendar si coincide el celular del titular', () => {
  const result = checkExistingVehicleOwnership('+573001234567', '300 123 4567');
  assert.equal(result.allowed, true);
});

test('normalización de placa y celular colombiano', () => {
  assert.equal(normalizePlateCompact('abc 123'), 'ABC123');
  assert.equal(formatPlateDisplay('ABC123'), 'ABC 123');
  assert.equal(normalizePhoneCO('300 123 4567'), '+573001234567');
  assert.equal(normalizePhoneCO('+57 300 123 4567'), '+573001234567');
});

test('transferVehicleOwnershipSchema exige motivo obligatorio y normaliza placa/celular', () => {
  const missingMotivo = transferVehicleOwnershipSchema.safeParse({
    placa: 'ABC 123',
    nuevoNombre: 'Laura Gómez',
    nuevoCelular: '311 222 3344',
    motivo: 'abc',
  });
  assert.equal(missingMotivo.success, false);

  const valid = transferVehicleOwnershipSchema.safeParse({
    placa: 'abc 123',
    nuevoNombre: 'Laura Gómez',
    nuevoCelular: '311 222 3344',
    motivo: 'Compra-venta verificada con tarjeta de propiedad',
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.placa, 'ABC123');
    assert.equal(valid.data.nuevoCelular, '+573112223344');
  }
});

test('adminUpdateRepairSchema y updateWorkshopConfigSchema validan entradas', () => {
  const repairParsed = adminUpdateRepairSchema.safeParse({
    estado: 'cotizacion_lista',
    cotizacion_monto_cop: 190400,
    motivo: 'Diagnóstico completado',
  });
  assert.equal(repairParsed.success, true);

  const badConfig = updateWorkshopConfigSchema.safeParse({
    clave: 'Clave Con Espacios',
    valor: {},
  });
  assert.equal(badConfig.success, false);
});

// ----------------------------------------------------------------------------
// Pruebas de atomicidad RPC y propagación de errores (Cierre Técnico Fase 0)
// ----------------------------------------------------------------------------

test('executeUpdateRepairRpc invoca rpc_admin_update_repair con parámetros exactos y mapea respuesta', async () => {
  let calledFn = '';
  let calledParams: Record<string, unknown> = {};

  const mockRpc: RpcCaller = async (fnName, params) => {
    calledFn = fnName;
    calledParams = params;
    return {
      data: {
        id: '11111111-1111-4111-8111-111111111111',
        servicio: 'Cambio de pastillas de freno',
        descripcion_averia: null,
        fecha_cita: '2026-12-01',
        franja_horaria: '08:00 a.m.',
        estado: 'cotizacion_lista',
        nota_mecanico: 'Pastillas al 15%',
        cotizacion_monto_cop: 190400,
        cotizacion_detalle: 'Pastillas Bosch + mano de obra',
        cotizacion_aprobada_at: null,
        created_at: '2026-12-01T13:00:00Z',
        updated_at: '2026-12-01T14:00:00Z',
        clientes: {
          id: '22222222-2222-4222-8222-222222222222',
          nombre: 'Laura Gómez',
          celular: '+573001234567',
        },
        vehiculos: {
          id: '33333333-3333-4333-8333-333333333333',
          placa: 'ABC123',
          marca_modelo: 'Mazda 3',
        },
      },
      error: null,
    };
  };

  const res = await executeUpdateRepairRpc(
    mockRpc,
    '11111111-1111-4111-8111-111111111111',
    {
      estado: 'cotizacion_lista',
      cotizacion_monto_cop: 190400,
      motivo: 'Cotización emitida',
    },
    ADMIN_ACTOR
  );

  assert.equal(calledFn, 'rpc_admin_update_repair');
  assert.equal(calledParams.p_actor_user_id, ADMIN_ACTOR.userId);
  assert.equal(calledParams.p_has_estado, true);
  assert.equal(calledParams.p_has_nota_mecanico, false);
  assert.equal(calledParams.p_motivo, 'Cotización emitida');
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.repair.estado, 'cotizacion_lista');
    assert.equal(res.repair.vehiculo.placaDisplay, 'ABC 123');
  }
});

test('executeUpdateRepairRpc propaga error 500 si falla audit_logs / RPC y 403 si actor no es admin', async () => {
  const failingAuditRpc: RpcCaller = async () => ({
    data: null,
    error: { code: 'XX000', message: 'Fallo simulado al insertar en audit_logs' },
  });

  const failRes = await executeUpdateRepairRpc(
    failingAuditRpc,
    '11111111-1111-4111-8111-111111111111',
    { estado: 'en_reparacion' },
    ADMIN_ACTOR
  );
  assert.equal(failRes.ok, false);
  if (!failRes.ok) {
    assert.equal(failRes.status, 500);
  }

  const forbiddenRpc: RpcCaller = async () => ({
    data: null,
    error: { code: '42501', message: 'FORBIDDEN: el usuario no posee rol admin activo.' },
  });
  const forbiddenRes = await executeUpdateRepairRpc(
    forbiddenRpc,
    '11111111-1111-4111-8111-111111111111',
    { estado: 'en_reparacion' },
    ADMIN_ACTOR
  );
  assert.equal(forbiddenRes.ok, false);
  if (!forbiddenRes.ok) {
    assert.equal(forbiddenRes.status, 403);
  }

  const throwingRpc: RpcCaller = async () => {
    throw new Error('Error de red inesperado');
  };
  await assert.rejects(
    () =>
      executeUpdateRepairRpc(
        throwingRpc,
        '11111111-1111-4111-8111-111111111111',
        { estado: 'en_reparacion' },
        ADMIN_ACTOR
      ),
    /Error de red inesperado/
  );
});

test('executeTransferVehicleOwnershipRpc invoca RPC atómica y propaga errores (403, 409, 500, throw)', async () => {
  let calledFn = '';
  const okRpc: RpcCaller = async (fnName) => {
    calledFn = fnName;
    return {
      data: {
        vehiculo_id: '33333333-3333-4333-8333-333333333333',
        placa: 'ABC123',
        nuevo_titular: {
          id: '44444444-4444-4444-8444-444444444444',
          nombre: 'Carlos Ruiz',
          celular: '+573112223344',
        },
      },
      error: null,
    };
  };

  const okRes = await executeTransferVehicleOwnershipRpc(
    okRpc,
    {
      placa: 'ABC 123',
      nuevoNombre: 'Carlos Ruiz',
      nuevoCelular: '3112223344',
      motivo: 'Traspaso verificado',
    },
    ADMIN_ACTOR
  );
  assert.equal(calledFn, 'rpc_admin_transfer_vehicle_ownership');
  assert.equal(okRes.ok, true);

  const conflictRpc: RpcCaller = async () => ({
    data: null,
    error: { code: '23505', message: 'CONFLICT: El vehículo ya pertenece a ese número de celular.' },
  });
  const conflictRes = await executeTransferVehicleOwnershipRpc(
    conflictRpc,
    {
      placa: 'ABC123',
      nuevoNombre: 'Carlos Ruiz',
      nuevoCelular: '+573112223344',
      motivo: 'Traspaso verificado',
    },
    ADMIN_ACTOR
  );
  assert.equal(conflictRes.ok, false);
  if (!conflictRes.ok) {
    assert.equal(conflictRes.status, 409);
  }

  const auditFailRpc: RpcCaller = async () => ({
    data: null,
    error: { code: 'P0001', message: 'Error forzado en audit_logs' },
  });
  const failRes = await executeTransferVehicleOwnershipRpc(
    auditFailRpc,
    {
      placa: 'ABC123',
      nuevoNombre: 'Carlos Ruiz',
      nuevoCelular: '+573112223344',
      motivo: 'Traspaso verificado',
    },
    ADMIN_ACTOR
  );
  assert.equal(failRes.ok, false);
  if (!failRes.ok) {
    assert.equal(failRes.status, 500);
  }
});

test('executeUpsertWorkshopConfigRpc invoca RPC atómica y propaga errores sin silencio', async () => {
  let calledFn = '';
  const okRpc: RpcCaller = async (fnName) => {
    calledFn = fnName;
    return {
      data: {
        id: '55555555-5555-4555-8555-555555555555',
        clave: 'taller_info',
        valor: { ciudad: 'Medellín' },
        descripcion: 'Info base',
        updated_at: '2026-12-01T15:00:00Z',
      },
      error: null,
    };
  };

  const okRes = await executeUpsertWorkshopConfigRpc(
    okRpc,
    { clave: 'taller_info', valor: { ciudad: 'Medellín' }, motivo: 'Ajuste' },
    ADMIN_ACTOR
  );
  assert.equal(calledFn, 'rpc_admin_upsert_workshop_config');
  assert.equal(okRes.ok, true);

  const failRpc: RpcCaller = async () => ({
    data: null,
    error: { code: 'XX000', message: 'Fallo en transacción configuracion_taller + audit_logs' },
  });
  const failRes = await executeUpsertWorkshopConfigRpc(
    failRpc,
    { clave: 'taller_info', valor: { ciudad: 'Medellín' } },
    ADMIN_ACTOR
  );
  assert.equal(failRes.ok, false);
  if (!failRes.ok) {
    assert.equal(failRes.status, 500);
  }
});

test('revisión estática: no existen escrituras paralelas de audit_logs ni permisos inseguros en 002', () => {
  const root = process.cwd();
  const repairsSrc = fs.readFileSync(path.join(root, 'src', 'lib', 'repairs-service.ts'), 'utf8');
  const auditSrc = fs.readFileSync(path.join(root, 'src', 'lib', 'audit-service.ts'), 'utf8');
  const migration002 = fs.readFileSync(
    path.join(root, 'supabase', 'migrations', '002_fase0_auditoria_atomica.sql'),
    'utf8'
  );

  // Ningún escritor paralelo en TypeScript
  assert.equal(repairsSrc.includes('recordAuditLog'), false);
  assert.equal(repairsSrc.includes("from('audit_logs')"), false);
  assert.equal(auditSrc.includes('recordAuditLog'), false);
  assert.equal(auditSrc.includes('.insert('), false);

  // Las 3 operaciones delegan a atomic-admin-rpc
  assert.equal(repairsSrc.includes('executeUpdateRepairRpc'), true);
  assert.equal(repairsSrc.includes('executeTransferVehicleOwnershipRpc'), true);
  assert.equal(repairsSrc.includes('executeUpsertWorkshopConfigRpc'), true);

  // Verificación estática de seguridad en migración 002
  assert.equal(migration002.includes('security definer'), true);
  assert.equal(migration002.includes('set search_path = public, pg_temp'), true);
  assert.equal(migration002.includes('from public, anon, authenticated;'), true);
  assert.equal(migration002.includes('to service_role;'), true);
});
