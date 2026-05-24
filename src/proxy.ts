import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const session = request.cookies.get('midnight_session');
  const { pathname } = request.nextUrl;

  // Let public resources, service workers, manifest files, favicons, 
  // login screens, and authentication routes bypass the session checks.
  const isPublicPath =
    pathname.includes('.') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/auth') ||
    pathname === '/login';

  if (isPublicPath) {
    return NextResponse.next();
  }

  // If session cookie is missing, redirect pages or block API requests
  if (!session) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static elements, image optimizations, and icons.
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
