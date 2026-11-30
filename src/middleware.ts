import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';
import { evaluateAdminAuthorization } from '@/lib/auth-guards';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtectedPage = pathname.startsWith('/admin') && !pathname.startsWith('/admin/login');
  const isProtectedApi = pathname.startsWith('/api/admin');

  if (!isProtectedPage && !isProtectedApi) {
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    if (isProtectedApi) {
      return NextResponse.json(
        { error: 'Configuración de autenticación incompleta en el servidor.' },
        { status: 500 }
      );
    }
    return NextResponse.redirect(new URL('/admin/login', request.url));
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (isProtectedApi) {
      return NextResponse.json({ error: 'No autorizado. Inicia sesión.' }, { status: 401 });
    }
    const loginUrl = new URL('/admin/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Verificación estricta de rol 'admin' usando política RLS perfiles_usuarios_select_own
  const { data: profile, error: profileError } = await supabase
    .from('perfiles_usuarios')
    .select('rol, activo')
    .eq('user_id', user.id)
    .maybeSingle();

  const evaluation = evaluateAdminAuthorization(
    user,
    profileError || !profile
      ? null
      : { rol: String(profile.rol), activo: Boolean(profile.activo) }
  );

  if (!evaluation.authorized) {
    if (isProtectedApi) {
      return NextResponse.json(
        { error: evaluation.message },
        { status: evaluation.status }
      );
    }

    return new NextResponse(
      '403 Forbidden — Acceso restringido al personal administrador de Taller Motor Norte.',
      {
        status: 403,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      }
    );
  }

  return response;
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
};
