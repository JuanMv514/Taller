export type UserRole = 'admin' | 'cliente';

export interface AdminActor {
  userId: string;
  email: string;
  rol: 'admin';
}

export interface UserProfileRecord {
  rol: string;
  activo: boolean;
}

export type AdminAuthEvaluation =
  | {
      authorized: true;
      actor: AdminActor;
    }
  | {
      authorized: false;
      status: 401 | 403;
      reason: 'unauthenticated' | 'forbidden';
      message: string;
    };

/**
 * Evalúa de forma pura si una sesión y su perfil en `perfiles_usuarios`
 * tienen permiso para operar rutas y vistas administrativas.
 */
export function evaluateAdminAuthorization(
  user: { id: string; email?: string | null } | null,
  profile: UserProfileRecord | null
): AdminAuthEvaluation {
  if (!user) {
    return {
      authorized: false,
      status: 401,
      reason: 'unauthenticated',
      message: 'No autorizado. Inicia sesión.',
    };
  }

  if (!profile || !profile.activo || profile.rol !== 'admin') {
    return {
      authorized: false,
      status: 403,
      reason: 'forbidden',
      message: 'Acceso denegado. Se requiere rol de administrador.',
    };
  }

  return {
    authorized: true,
    actor: {
      userId: user.id,
      email: user.email ?? 'admin',
      rol: 'admin',
    },
  };
}
