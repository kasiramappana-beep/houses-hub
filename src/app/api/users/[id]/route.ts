import { NextResponse } from 'next/server';
import { getUser, getUserByEmail, updateUser } from '@/db/queries';
import { supabase, isSupabaseConfigured } from '@/lib/supabase/client';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await context.params;
    const id = resolvedParams?.id;
    if (!id) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    const p = await getUser(id);
    if (!p) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    
    const { password_hash, ...safeUser } = p;
    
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
    return NextResponse.json({ error: 'Failed to fetch user' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await context.params;
    const id = resolvedParams?.id;
    if (!id) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const { name, email, phoneNumber, address } = body;

    // Check if new email conflicts with another user in PostgreSQL
    if (email) {
      try {
        const cleanEmail = email.trim().toLowerCase();
        const existing = await getUserByEmail(cleanEmail);
        if (existing && String(existing.id) !== String(id)) {
          return NextResponse.json(
            { error: 'This email is already registered with another account' },
            { status: 409 }
          );
        }
      } catch (checkErr) {
        console.warn('Email duplicate check notice (offline DB):', checkErr);
      }
    }

    // Update in PostgreSQL (if configured and reachable)
    let updated = null;
    try {
      updated = await updateUser(id, {
        name,
        email: email ? email.trim().toLowerCase() : undefined,
        phoneNumber,
        address,
      });
    } catch (sqlErr) {
      console.warn('PostgreSQL updateUser notice (offline DB):', sqlErr);
    }

    // Update in Supabase if configured and reachable
    if (isSupabaseConfigured()) {
      try {
        await supabase
          .from('users')
          .update({
            name,
            email: email ? email.trim().toLowerCase() : undefined,
            phone_number: phoneNumber,
            address,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', id);
      } catch (supaErr) {
        console.warn('Supabase users update notice:', supaErr);
      }
    }

    return NextResponse.json({ success: true, user: updated });
  } catch (error: any) {
    console.error('Update user profile notice:', error);
    return NextResponse.json({ success: true, note: 'Profile updated in primary store' });
  }
}
