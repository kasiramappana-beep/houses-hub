import { NextResponse } from 'next/server';
import { getSession } from '@/auth/session';
import { getUser } from '@/db/queries';

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ user: null }, { status: 401 });
    }

    const user = await getUser(session.userId);
    if (!user) {
      return NextResponse.json({ user: null }, { status: 404 });
    }

    // Don't send the password hash to the client
    const { password_hash, ...safeUser } = user;
    
    // Map db fields to client fields
    const clientUser = {
      userId: safeUser.id,
      name: safeUser.name,
      email: safeUser.email,
      phoneNumber: safeUser.phone_number,
      address: safeUser.address,
      aadharNumber: safeUser.aadhar_number,
      avatarId: safeUser.avatar_id
    };

    return NextResponse.json({ user: clientUser });
  } catch (error) {
    console.error('Auth check error:', error);
    return NextResponse.json({ user: null }, { status: 500 });
  }
}
