import { NextResponse } from 'next/server';
import { getUserByEmail } from '@/db/queries';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, currentUserId } = body;

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ available: false, error: 'Email is required' }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();

    // 1. Check in PostgreSQL database
    const existingPgUser = await getUserByEmail(cleanEmail);
    if (existingPgUser) {
      if (currentUserId && String(existingPgUser.id) === String(currentUserId)) {
        return NextResponse.json({ available: true, isSelf: true });
      }
      return NextResponse.json({
        available: false,
        error: 'This email is already registered with another account',
      });
    }

    // 2. Check in Supabase users table if configured
    if (isSupabaseConfigured()) {
      const { data: supaUsers } = await supabase
        .from('users')
        .select('user_id, email')
        .eq('email', cleanEmail)
        .limit(1);

      if (supaUsers && supaUsers.length > 0) {
        const found = supaUsers[0];
        if (currentUserId && String(found.user_id) === String(currentUserId)) {
          return NextResponse.json({ available: true, isSelf: true });
        }
        return NextResponse.json({
          available: false,
          error: 'This email is already registered with another account',
        });
      }
    }

    return NextResponse.json({ available: true });
  } catch (err: any) {
    console.error('Check email error:', err);
    return NextResponse.json({ available: true, error: null });
  }
}
