import { createSupabaseAdminClient } from './supabase/admin';

export interface AuditLogRow {
  id: string;
  actor_user_id: string | null;
  actor_email: string;
  actor_rol: string;
  entidad: string;
  registro_id: string;
  accion: string;
  datos_anteriores: Record<string, unknown> | null;
  datos_nuevos: Record<string, unknown> | null;
  motivo: string | null;
  created_at: string;
}

/**
 * Consulta de solo lectura de la bitácora inmutable `public.audit_logs`.
 * Todas las escrituras de auditoría se ejecutan atómicamente dentro de las RPCs de PostgreSQL.
 */
export async function listAuditLogsForAdmin(limit = 50): Promise<AuditLogRow[]> {
  const supabase = createSupabaseAdminClient();
  const safeLimit = Math.min(Math.max(limit, 1), 200);

  const { data, error } = await supabase
    .from('audit_logs')
    .select(
      'id, actor_user_id, actor_email, actor_rol, entidad, registro_id, accion, datos_anteriores, datos_nuevos, motivo, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(safeLimit);

  if (error) {
    console.error('[Supabase][listAuditLogsForAdmin]', error);
    throw new Error(`Error al consultar audit_logs: ${error.message}`);
  }

  return (data ?? []) as AuditLogRow[];
}
