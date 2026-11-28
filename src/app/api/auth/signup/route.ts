import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { createUser, getUserByEmail } from '@/db/queries';
import { createSession } from '@/auth/session';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { fullName, email, password, phoneNumber, fullAddress, aadharNumber } = body;

    if (!email || !password || !fullName) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const existingUser = await getUserByEmail(email);
    if (existingUser) {
      return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const userId = uuidv4();

    await createUser({
      id: userId,
      name: fullName,
      email,
      phoneNumber,
      address: fullAddress,
      aadharNumber,
      passwordHash,
    });

    await createSession(userId);

    return NextResponse.json({ success: true, userId });
  } catch (error: any) {
    console.error('Signup error:', error);
    return NextResponse.json({ error: 'Failed to create account' }, { status: 500 });
  }
}
