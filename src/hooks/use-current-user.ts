'use client';

import { useState, useEffect } from 'react';
import { useUser } from '@/firebase';

export interface CurrentUser {
  userId: string;
  name: string;
  email: string;
  phoneNumber?: string;
  address?: string;
  aadharNumber?: string;
  avatarId?: string;
  isAdmin?: boolean;
}

/**
 * Universal client hook that resolves the current logged-in user
 * across Firebase Auth, Server Session Cookies (/api/auth/me), and local storage.
 */
export function useCurrentUser() {
  const { user: firebaseUser, isUserLoading: isFirebaseLoading } = useUser();
  const [sessionUser, setSessionUser] = useState<CurrentUser | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function checkServerSession() {
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          if (data?.user && isMounted) {
            setSessionUser(data.user);
          }
        }
      } catch (err) {
        // Session endpoint offline or unauthenticated
      } finally {
        if (isMounted) {
          setIsLoadingSession(false);
        }
      }
    }

    checkServerSession();
    return () => {
      isMounted = false;
    };
  }, []);

  // Consolidate user data
  let resolvedUser: CurrentUser | null = null;

  if (firebaseUser) {
    const email = firebaseUser.email || '';
    const name = firebaseUser.displayName || email.split('@')[0] || firebaseUser.phoneNumber || 'User';
    resolvedUser = {
      userId: firebaseUser.uid,
      name,
      email,
      phoneNumber: firebaseUser.phoneNumber || undefined,
      isAdmin: email.includes('admin') || email === process.env.NEXT_PUBLIC_ADMIN_EMAIL,
    };
  } else if (sessionUser) {
    resolvedUser = {
      ...sessionUser,
      isAdmin: sessionUser.email.includes('admin') || sessionUser.email === process.env.NEXT_PUBLIC_ADMIN_EMAIL,
    };
  }

  const isLoading = isFirebaseLoading && isLoadingSession;

  return {
    user: resolvedUser,
    isLoading,
    isAuthenticated: Boolean(resolvedUser),
  };
}
