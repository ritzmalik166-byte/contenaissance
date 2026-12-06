
import { NextRequest, NextResponse } from 'next/server';
import { nameError, emailError } from '@/lib/journey/contact-data';

export const runtime = 'nodejs';

const LIVE_OTP_API =
  process.env.OTP_API_URL || 'http://localhost:3000/api/otp';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (body?.action !== 'send' && body?.action !== 'verify') {
      return NextResponse.json(
        { error: 'Action must be send or verify.' },
        { status: 400 }
      );
    }

    // refuse a bad name/email before an OTP is ever sent
    if (body.action === 'send' && (body.fullName !== undefined || body.email !== undefined)) {
      const invalid = nameError(body.fullName) || emailError(body.email);
      if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
    }

    const cookie = request.headers.get('cookie');
    const forwardedFor =
      request.headers.get('x-forwarded-for') ||
      request.headers.get('x-real-ip');
    const userAgent = request.headers.get('user-agent');

    const OTP_ENDPOINT = `${LIVE_OTP_API.replace(/\/+$/, '')}/api/otp`;

    const upstream = await fetch(OTP_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cookie ? { Cookie: cookie } : {}),
        ...(forwardedFor ? { 'X-Forwarded-For': forwardedFor } : {}),
        ...(userAgent ? { 'User-Agent': userAgent } : {}),
      },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });

    const data = await upstream.json().catch(() => ({
      error: 'Invalid response from OTP server.',
    }));

    const response = NextResponse.json(data, {
      status: upstream.status,
    });

    const setCookies = upstream.headers.getSetCookie();

    for (const originalCookie of setCookies) {
      const rewrittenCookie = originalCookie
        .replace(/;\s*Domain=[^;]*/gi, '')
        .replace(/;\s*Path=[^;]*/gi, '')
        .replace(/;\s*SameSite=[^;]*/gi, '')
        .replace(/;\s*Secure/gi, '');

      response.headers.append(
        'Set-Cookie',
        `${rewrittenCookie}; Path=/api/otp-proxy; HttpOnly; SameSite=Lax`
      );
    }

    return response;
  } catch (error) {
    console.error('[otp-proxy] Request failed:', error);

    return NextResponse.json(
      { error: 'Unable to connect to the live OTP service.' },
      { status: 502 }
    );
  }
}
