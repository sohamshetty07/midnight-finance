import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const PASSCODE = process.env.APP_PASSCODE || '1234';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { pin } = body;

    if (!pin) {
      return NextResponse.json({ success: false, error: 'Passcode PIN is required' }, { status: 400 });
    }

    if (pin !== PASSCODE) {
      return NextResponse.json({ success: false, error: 'Incorrect passcode' }, { status: 401 });
    }

    // Set secure HttpOnly session cookie
    const cookieStore = await cookies();
    cookieStore.set('midnight_session', 'session_active', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 30, // 30 days validity
      path: '/',
      sameSite: 'strict',
    });

    return NextResponse.json({ success: true, message: 'Authentication successful' });
  } catch (error: any) {
    console.error('Authentication error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
