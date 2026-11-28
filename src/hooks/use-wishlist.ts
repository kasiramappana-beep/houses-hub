'use client';

import { useState, useEffect, useCallback } from 'react';
import { useUser, useFirestore } from '@/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';

const STORAGE_KEY = 'houses_hub_wishlist';
const WISHLIST_EVENT = 'houses_hub_wishlist_updated';

export function useWishlist() {
  const { user } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();

  const [wishlist, setWishlist] = useState<string[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // 1. Immediately read from localStorage on client mount (runs on browser hydration)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setWishlist(parsed.map(String));
        }
      }
    } catch (e) {
      console.warn('Error reading local wishlist:', e);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  // 2. Sync with Firestore when user logs in
  useEffect(() => {
    let isMounted = true;

    async function syncWithFirestore() {
      if (!firestore || !user?.uid) return;

      try {
        const userRef = doc(firestore, 'users', user.uid);
        const snap = await getDoc(userRef);

        const localSaved: string[] = (() => {
          try {
            const saved = localStorage.getItem(STORAGE_KEY);
            return saved ? JSON.parse(saved).map(String) : [];
          } catch {
            return [];
          }
        })();

        if (snap.exists() && isMounted) {
          const data = snap.data();
          const remoteWishlist: string[] = Array.isArray(data.wishlist) ? data.wishlist.map(String) : [];
          const merged = Array.from(new Set([...remoteWishlist, ...localSaved]));

          setWishlist(merged);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
          } catch {}

          if (merged.length !== remoteWishlist.length) {
            await setDoc(userRef, { wishlist: merged, updatedAt: new Date().toISOString() }, { merge: true });
          }
        } else if (isMounted) {
          // If user document is new, seed with local saved items
          if (localSaved.length > 0) {
            setWishlist(localSaved);
            await setDoc(userRef, { wishlist: localSaved, updatedAt: new Date().toISOString() }, { merge: true });
          }
        }
      } catch (err) {
        console.warn('Error syncing wishlist with Firestore:', err);
      }
    }

    syncWithFirestore();

    return () => {
      isMounted = false;
    };
  }, [firestore, user?.uid]);

  // 3. Listen for changes emitted by other components, tabs, or storage events
  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<{ wishlist: string[] }>;
      if (customEvent.detail && Array.isArray(customEvent.detail.wishlist)) {
        setWishlist(customEvent.detail.wishlist.map(String));
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            setWishlist(parsed.map(String));
          }
        } catch {}
      }
    };

    window.addEventListener(WISHLIST_EVENT, handleUpdate);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(WISHLIST_EVENT, handleUpdate);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const isInWishlist = useCallback((propertyId: string) => {
    if (!propertyId) return false;
    const strId = String(propertyId).trim();
    return wishlist.some((id) => String(id).trim() === strId);
  }, [wishlist]);

  const toggleWishlist = useCallback(async (propertyId: string, propertyTitle?: string) => {
    if (!propertyId) return false;
    const strId = String(propertyId).trim();

    let currentList: string[] = [];
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) currentList = parsed.map(String);
        }
      } catch {}
    }

    if (currentList.length === 0 && wishlist.length > 0) {
      currentList = [...wishlist];
    }

    const exists = currentList.some((id) => String(id).trim() === strId);
    const updated = exists 
      ? currentList.filter((id) => String(id).trim() !== strId) 
      : [...currentList, strId];

    // Optimistic local state update
    setWishlist(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {}

    // Broadcast event across components, tabs, and windows
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(WISHLIST_EVENT, {
          detail: { wishlist: updated, propertyId: strId, added: !exists },
        })
      );
    }

    // Persist to Firestore if user is authenticated
    if (firestore && user?.uid) {
      try {
        const userRef = doc(firestore, 'users', user.uid);
        await setDoc(
          userRef,
          { wishlist: updated, updatedAt: new Date().toISOString() },
          { merge: true }
        );
      } catch (err) {
        console.warn('Failed to update wishlist in Firestore:', err);
      }
    }

    // Inform user via toast
    if (!exists) {
      toast({
        title: 'Saved to Wishlist ❤️',
        description: propertyTitle
          ? `"${propertyTitle.slice(0, 24)}${propertyTitle.length > 24 ? '...' : ''}" saved! We'll alert you if price drops or add-ons are offered.`
          : "Property saved! We'll alert you if price drops or add-ons are offered.",
      });
    } else {
      toast({
        title: 'Removed from Wishlist',
        description: 'Property removed from your wishlist.',
      });
    }

    return !exists;
  }, [wishlist, firestore, user?.uid, toast]);

  return {
    wishlist,
    isInWishlist,
    toggleWishlist,
    isLoading: !isLoaded,
    count: wishlist.length,
  };
}

