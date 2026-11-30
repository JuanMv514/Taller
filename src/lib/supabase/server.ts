import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  AdminActor,
  evaluateAdminAuthorization,
  UserProfileRecord,
} from '@/lib/auth-guards';
import { createSupabaseAdminClient } from './admin';

export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      'Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY en las variables de entorno.'
    );
  }

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Ignorado cuando se invoca desde un Server Component de solo lectura
        }
      },
    },
  });
}

async function fetchUserProfileByUserId(userId: string): Promise<UserProfileRecord | null> {
  const adminClient = createSupabaseAdminClient();
  const { data, error } = await adminClient
    .from('perfiles_usuarios')
    .select('rol, activo')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('[Supabase][fetchUserProfileByUserId]', error);
    return null;
  }

  if (!data) return null;
  return {
    rol: String(data.rol),
    activo: Boolean(data.activo),
  };
}

export type AdminPageAuthResult =
  | { status: 'authorized'; actor: AdminActor }
  | { status: 'unauthenticated' }
  | { status: 'forbidden'; email: string };

/**
 * Verificación estricta de sesión y rol `admin` para Server Components bajo `/admin`.
 */
export async function requireAdminPage(): Promise<AdminPageAuthResult> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { status: 'unauthenticated' };
  }

  const profile = await fetchUserProfileByUserId(user.id);
  const evaluation = evaluateAdminAuthorization(user, profile);

  if (!evaluation.authorized) {
    return evaluation.reason === 'unauthenticated'
      ? { status: 'unauthenticated' }
      : { status: 'forbidden', email: user.email ?? '' };
  }

  return { status: 'authorized', actor: evaluation.actor };
}

/**
 * Verificación estricta de sesión y rol `admin` para Route Handlers bajo `/api/admin/*`.
 * Devuelve `401` si no hay sesión y `403` si el usuario autenticado no tiene rol `admin`.
 */
export async function requireAdminApi(): Promise<
  | { ok: true; actor: AdminActor }
  | { ok: false; response: NextResponse }
> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'No autorizado. Inicia sesión.' }, { status: 401 }),
    };
  }

  const profile = await fetchUserProfileByUserId(user.id);
  const evaluation = evaluateAdminAuthorization(user, profile);

  if (!evaluation.authorized) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: evaluation.message },
        { status: evaluation.status }
      ),
    };
  }

  return { ok: true, actor: evaluation.actor };
}
