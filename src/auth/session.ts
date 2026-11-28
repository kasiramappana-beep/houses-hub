import { cookies } from 'next/headers';
import { v4 as uuidv4 } from 'uuid';

export async function createSession(userId: string) {
  const sessionId = uuidv4();
  const cookieStore = await cookies();
  
  cookieStore.set('session', JSON.stringify({ userId, sessionId }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 1 week
  });
}

export async function getSession() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('session');
  
  if (!sessionCookie?.value) return null;
  
  try {
    return JSON.parse(sessionCookie.value) as { userId: string, sessionId: string };
  } catch (error) {
    return null;
  }
}

export async function deleteSession() {
  const cookieStore = await cookies();
  cookieStore.delete('session');
}
