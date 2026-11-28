'use client';

/**
 * @fileOverview MY PROFILE PAGE
 * User dashboard to manage personal details and property history.
 * 
 * ERROR FIXES:
 * - Resolved hydration mismatch on 'creationTime' by guarding with 'mounted' state.
 * - Centralized component imports.
 */

import { useState, useEffect, useMemo } from 'react';
import { useUser, useFirestore, useCollection, useDoc, useMemoFirebase } from '@/firebase';
import { collection, query, where, doc, deleteDoc, getDoc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PropertyCard } from '@/components/property/property-card';
import { Loader, Calendar, Building, Home, PlusCircle, History, Edit2, Phone, MapPin, Trash2, Heart, Bell, BellOff, Settings, Sparkles, User as UserIcon, Mail, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Property } from '@/lib/types';
import { properties as mockProperties } from '@/lib/data';
import { useWishlist } from '@/hooks/use-wishlist';
import { useNotifications } from '@/hooks/use-notifications';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { setDocumentNonBlocking } from '@/firebase';
import { useToast } from '@/hooks/use-toast';

const COMMON_DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'gmil.com': 'gmail.com',
  'gmaik.com': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yaho.co.in': 'yahoo.co.in',
  'hotmial.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outloo.com': 'outlook.com',
  'icld.com': 'icloud.com',
};

function checkEmailTypo(emailStr: string): string | null {
  const parts = emailStr.split('@');
  if (parts.length !== 2) return null;
  const domain = parts[1].toLowerCase().trim();
  const suggestedDomain = COMMON_DOMAIN_TYPOS[domain];
  return suggestedDomain ? `${parts[0]}@${suggestedDomain}` : null;
}

const profileSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().optional(),
  email: z.string().min(1, 'Email address is required'),
  phoneNumber: z.string().optional(),
  address: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export default function MyProfilePage() {
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<'rentals' | 'sales' | 'wishlist' | 'settings'>('rentals');

  // Email Real-Time Validation & Duplicate Check State
  const [emailStatus, setEmailStatus] = useState<'idle' | 'checking' | 'valid' | 'invalid'>('idle');
  const [emailFeedback, setEmailFeedback] = useState<string>('');
  const [typoSuggestion, setTypoSuggestion] = useState<string | null>(null);
  const [isEmailAvailable, setIsEmailAvailable] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavedSuccess, setIsSavedSuccess] = useState(false);

  // Account Wishlist State
  const { wishlist, isLoading: isWishlistSyncing } = useWishlist();
  const [wishlistProperties, setWishlistProperties] = useState<Property[]>([]);
  const [isWishlistLoading, setIsWishlistLoading] = useState(false);

  // Notification Preferences State & Simple Toggles
  const {
    notifications,
    unreadCount,
    markAllAsRead,
    hasPushPermission,
    requestPushPermission,
    disableNotifications,
  } = useNotifications();

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const tabParam = urlParams.get('tab');
      if (tabParam === 'wishlist' || tabParam === 'sales' || tabParam === 'rentals' || tabParam === 'settings' || tabParam === 'edit') {
        if (tabParam === 'edit') {
          setIsEditDialogOpen(true);
          setActiveTab('settings');
        } else {
          setActiveTab(tabParam as any);
        }
      }
    }
  }, []);

  // Fetch properties currently saved in the account wishlist
  useEffect(() => {
    if (!wishlist || wishlist.length === 0) {
      setWishlistProperties([]);
      setIsWishlistLoading(false);
      return;
    }

    let isMounted = true;
    setIsWishlistLoading(true);

    async function loadWishlistProperties() {
      const items: Property[] = [];
      const collections = ['rental_properties', 'sale_properties', 'properties'];

      for (const propId of wishlist) {
        if (!propId) continue;
        let found = false;

        // 1. Check in mockProperties first
        const mockMatch = mockProperties.find(
          (p) => String(p.id) === String(propId) || String(p.propertyId) === String(propId)
        );
        if (mockMatch) {
          items.push(mockMatch);
          found = true;
          continue;
        }

        // 2. Check in Firestore collections if firestore available
        if (firestore) {
          for (const coll of collections) {
            try {
              const docSnap = await getDoc(doc(firestore, coll, propId));
              if (docSnap.exists()) {
                items.push({ id: docSnap.id, propertyId: docSnap.id, ...docSnap.data() } as Property);
                found = true;
                break;
              }
            } catch (e) {}
          }
        }

        // 3. Check /api/properties/[id] fallback if not found in mock or Firestore
        if (!found) {
          try {
            const res = await fetch(`/api/properties/${propId}`);
            if (res.ok) {
              const data = await res.json();
              if (data.property) {
                items.push(data.property);
                found = true;
              }
            }
          } catch (e) {}
        }
      }

      if (isMounted) {
        setWishlistProperties(items);
        setIsWishlistLoading(false);
      }
    }

    loadWishlistProperties();

    return () => {
      isMounted = false;
    };
  }, [firestore, wishlist]);

  const userDocRef = useMemoFirebase(() => {
    if (!firestore || !user?.uid) return null;
    return doc(firestore, 'users', user.uid);
  }, [firestore, user?.uid]);
  const { data: dbUser, isLoading: isDbUserLoading } = useDoc(userDocRef);

  const rentalQuery = useMemoFirebase(() => {
    if (!firestore || !user?.uid) return null;
    return query(collection(firestore, 'rental_properties'), where('ownerId', '==', user.uid));
  }, [firestore, user?.uid]);
  const { data: rawRentals, isLoading: isRentalsLoading } = useCollection<Property>(rentalQuery);

  const saleQuery = useMemoFirebase(() => {
    if (!firestore || !user?.uid) return null;
    return query(collection(firestore, 'sale_properties'), where('ownerId', '==', user.uid));
  }, [firestore, user?.uid]);
  const { data: rawSales, isLoading: isSalesLoading } = useCollection<Property>(saleQuery);

  const generalQuery = useMemoFirebase(() => {
    if (!firestore || !user?.uid) return null;
    return query(collection(firestore, 'properties'), where('ownerId', '==', user.uid));
  }, [firestore, user?.uid]);
  const { data: rawGeneral } = useCollection<Property>(generalQuery);

  const rentals = useMemo<Property[]>(() => {
    const combined = [
      ...(rawRentals || []),
      ...(rawGeneral || []).filter((p) => !p.listingType || p.listingType === 'rental')
    ];
    const uniqueMap = new Map<string, Property>();
    combined.forEach((p) => {
      const pId = p.id || p.propertyId;
      if (pId && !uniqueMap.has(pId)) uniqueMap.set(pId, p);
    });
    return Array.from(uniqueMap.values());
  }, [rawRentals, rawGeneral]);

  const sales = useMemo<Property[]>(() => {
    const combined = [
      ...(rawSales || []),
      ...(rawGeneral || []).filter((p) => p.listingType === 'sale')
    ];
    const uniqueMap = new Map<string, Property>();
    combined.forEach((p) => {
      const pId = p.id || p.propertyId;
      if (pId && !uniqueMap.has(pId)) uniqueMap.set(pId, p);
    });
    return Array.from(uniqueMap.values());
  }, [rawSales, rawGeneral]);

  const displayName = dbUser?.name || user?.displayName || 'User';
  const names = displayName.split(' ');
  const defaultFirstName = names[0] || '';
  const defaultLastName = names.slice(1).join(' ') || '';

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: defaultFirstName,
      lastName: defaultLastName,
      email: dbUser?.email || user?.email || '',
      phoneNumber: dbUser?.phoneNumber || '',
      address: dbUser?.address || '',
    },
  });

  useEffect(() => {
    if (dbUser || user) {
      const dbNames = (dbUser?.name || user?.displayName || '').split(' ');
      form.reset({
        firstName: dbNames[0] || '',
        lastName: dbNames.slice(1).join(' ') || '',
        email: dbUser?.email || user?.email || '',
        phoneNumber: dbUser?.phoneNumber || user?.phoneNumber || '',
        address: dbUser?.address || '',
      });
    }
  }, [dbUser, user, form]);

  // Real-Time Email Validation & Duplicate Check Effect
  const emailValue = form.watch('email');

  useEffect(() => {
    if (emailValue === undefined) return;
    const trimmed = (emailValue || '').trim();

    setTypoSuggestion(null);

    // 1. Required non-empty check
    if (!trimmed) {
      setEmailStatus('idle');
      setEmailFeedback('');
      setIsEmailAvailable(false);
      return;
    }

    // 2. Check for consecutive dots
    if (trimmed.includes('..')) {
      setEmailStatus('invalid');
      setEmailFeedback('Email address cannot contain consecutive dots (..)');
      setIsEmailAvailable(false);
      return;
    }

    // 3. Standard email regex check (name@domain.tld)
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
    if (!emailRegex.test(trimmed)) {
      setEmailStatus('invalid');
      setEmailFeedback('Please enter a valid email address (e.g. name@domain.com)');
      setIsEmailAvailable(false);
      return;
    }

    // 4. Domain extension check (at least 2 chars after last dot)
    const atParts = trimmed.split('@');
    const domainParts = atParts[1]?.split('.') || [];
    const tld = domainParts[domainParts.length - 1];
    if (!tld || tld.length < 2) {
      setEmailStatus('invalid');
      setEmailFeedback('Please provide a valid domain extension (e.g. .com, .in)');
      setIsEmailAvailable(false);
      return;
    }

    // 5. Common domain typo warning
    const typo = checkEmailTypo(trimmed);
    if (typo) {
      setTypoSuggestion(typo);
    }

    // 6. Check if email matches current logged-in user's own email
    const userCurrentEmail = (dbUser?.email || user?.email || '').toLowerCase().trim();
    if (userCurrentEmail && trimmed.toLowerCase() === userCurrentEmail) {
      setEmailStatus('valid');
      setEmailFeedback('');
      setIsEmailAvailable(true);
      return;
    }

    // 7. Debounced duplicate check (500ms after user stops typing)
    setEmailStatus('checking');
    setEmailFeedback('');
    const handler = setTimeout(async () => {
      try {
        const res = await fetch('/api/users/check-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: trimmed,
            currentUserId: user?.uid,
          }),
        });

        if (!res.ok) {
          setEmailStatus('valid');
          setEmailFeedback('');
          setIsEmailAvailable(true);
          return;
        }

        const data = await res.json();
        if (!data.available) {
          setEmailStatus('invalid');
          setEmailFeedback(data.error || 'This email is already registered with another account');
          setIsEmailAvailable(false);
        } else {
          setEmailStatus('valid');
          setEmailFeedback('');
          setIsEmailAvailable(true);
        }
      } catch (e) {
        setEmailStatus('valid');
        setEmailFeedback('');
        setIsEmailAvailable(true);
      }
    }, 500);

    return () => {
      clearTimeout(handler);
    };
  }, [emailValue, dbUser?.email, user?.email, user?.uid]);

  const onProfileSubmit = async (data: ProfileFormValues) => {
    if (!user?.uid) return;

    const fullName = [data.firstName, data.lastName].filter(Boolean).join(' ').trim();
    const cleanEmail = data.email.trim().toLowerCase();

    setIsSubmitting(true);
    try {
      // 1. Update Firestore user document (Primary persistent store)
      if (firestore && userDocRef) {
        setDocumentNonBlocking(userDocRef, {
          id: user.uid,
          name: fullName,
          email: cleanEmail,
          phoneNumber: data.phoneNumber || '',
          address: data.address || '',
          updatedAt: new Date().toISOString(),
        }, { merge: true });
      }

      // 2. Secondary sync to SQL / Supabase (resilient and non-blocking for offline DBs)
      try {
        const res = await fetch(`/api/users/${user.uid}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: fullName,
            email: cleanEmail,
            phoneNumber: data.phoneNumber,
            address: data.address,
          }),
        });

        if (res.status === 409) {
          const errData = await res.json().catch(() => ({}));
          const errMsg = errData.error || 'This email is already registered with another account';
          setEmailStatus('invalid');
          setEmailFeedback(errMsg);
          setIsEmailAvailable(false);
          throw new Error(errMsg);
        }
      } catch (syncErr: any) {
        if (syncErr.message?.includes('already registered')) {
          throw syncErr;
        }
        console.warn('Secondary profile sync notice:', syncErr);
      }

      // 3. Trigger Saved state: show tick mark on Save button
      setIsSavedSuccess(true);
      toast({
        title: "Profile Updated",
        description: "Your contact info and email have been saved successfully.",
      });

      // 4. Show tick mark briefly, then close modal and return back from page
      setTimeout(() => {
        setIsEditDialogOpen(false);
        setIsSavedSuccess(false);
        if (typeof window !== 'undefined') {
          if (window.history.length > 1) {
            router.back();
          } else {
            router.push('/');
          }
        }
      }, 700);
    } catch (err: any) {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: err.message || "Could not save profile.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteProperty = async (property: Property) => {
    if (!window.confirm("Are you sure you want to delete this listing? This action cannot be undone.")) return;
    if (!firestore || !user?.uid) return;
    try {
      let collName = 'properties';
      if (property.listingType === 'rental') collName = 'rental_properties';
      if (property.listingType === 'sale') collName = 'sale_properties';
      
      const propId = property.id || property.propertyId;
      if (!propId) return;

      await deleteDoc(doc(firestore, collName, propId));
      if (collName !== 'properties') {
        try { await deleteDoc(doc(firestore, 'properties', propId)); } catch(e) {}
      }

      toast({
        title: "Listing Deleted",
        description: "Your property has been removed.",
      });
    } catch (error) {
      console.error("Error deleting property:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not delete property.",
      });
    }
  };

  if (isUserLoading || isDbUserLoading || !mounted) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    if (activeTab === 'wishlist') {
      return (
        <div className="container mx-auto max-w-6xl px-3 sm:px-4 py-8 sm:py-16 animate-in fade-in duration-300">
          <div className="mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/40 pb-5">
            <div>
              <div className="flex items-center gap-2.5">
                <Heart className="h-6 w-6 text-rose-500 fill-rose-500" />
                <h1 className="font-headline text-2xl sm:text-3xl font-black uppercase tracking-tight text-foreground">
                  Saved Properties ({wishlist?.length || 0})
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                Properties saved to your local wishlist on this device.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <Button asChild size="sm" variant="outline" className="rounded-full text-xs font-bold uppercase tracking-wider">
                <Link href="/login">Sign In to Sync</Link>
              </Button>
              <Button asChild size="sm" className="rounded-full text-xs font-bold uppercase tracking-wider">
                <Link href="/">Browse Listings</Link>
              </Button>
            </div>
          </div>

          {isWishlistLoading ? (
            <div className="flex justify-center py-20">
              <Loader className="animate-spin h-10 w-10 text-primary" />
            </div>
          ) : wishlistProperties && wishlistProperties.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:gap-8 md:grid-cols-2">
              {wishlistProperties.map((property) => (
                <div key={property.id || property.propertyId} className="relative group/listing">
                  <PropertyCard property={property} />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-[2rem] sm:rounded-[2.5rem] border-2 border-dashed py-16 sm:py-24 text-center text-muted-foreground bg-muted/10 p-4">
              <div className="mb-4 h-16 w-16 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-500">
                <Heart className="h-8 w-8 stroke-[2]" />
              </div>
              <p className="text-lg sm:text-xl font-bold uppercase tracking-tight text-foreground">Your Wishlist is Empty</p>
              <p className="mt-1 text-xs sm:text-sm max-w-sm">Tap the love symbol (heart) on any property card to save your favorite listings here.</p>
              <Button asChild className="mt-6 rounded-full px-8 font-black uppercase text-xs">
                <Link href="/">Explore Properties</Link>
              </Button>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] flex-col items-center justify-center gap-4">
        <h2 className="text-2xl font-bold uppercase tracking-tight">Please sign in</h2>
        <Button asChild className="rounded-full px-8">
          <Link href="/login">Sign In to Dashboard</Link>
        </Button>
      </div>
    );
  }

  // Safe locale date string for hydration
  const memberSince = user.metadata.creationTime ? new Date(user.metadata.creationTime).toLocaleDateString() : 'Recently';

  return (
    <div className="container mx-auto max-w-6xl px-3 sm:px-4 py-6 sm:py-16">
      <div className="grid grid-cols-1 gap-6 sm:gap-12 lg:grid-cols-4">
        {/* Profile Sidebar */}
        <div className="lg:col-span-1">
          <Card className="sticky top-24 rounded-3xl shadow-xl overflow-hidden">
            <CardHeader className="text-center bg-muted/30 pb-10 pt-10">
              <div className="mx-auto mb-4 h-24 w-24 rounded-full bg-primary/10 flex items-center justify-center border-4 border-background shadow-inner">
                <span className="text-4xl font-black text-primary uppercase">{displayName.charAt(0)}</span>
              </div>
              <CardTitle className="font-headline text-2xl uppercase tracking-tight">{displayName}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 pt-8">
              <div className="space-y-4">
                <div className="flex items-center gap-3 text-sm font-medium text-muted-foreground">
                  <Calendar size={18} className="text-primary" />
                  <span>Joined {memberSince}</span>
                </div>
                {(dbUser?.email || user?.email) && (
                  <div className="flex items-center gap-3 text-sm font-medium text-muted-foreground truncate">
                    <Mail size={18} className="text-primary shrink-0" />
                    <span className="truncate">{dbUser?.email || user?.email}</span>
                  </div>
                )}
                {dbUser?.phoneNumber && (
                  <div className="flex items-center gap-3 text-sm font-medium text-muted-foreground">
                    <Phone size={18} className="text-primary" />
                    <span>{dbUser.phoneNumber}</span>
                  </div>
                )}
                {dbUser?.address && (
                  <div className="flex items-center gap-3 text-sm font-medium text-muted-foreground">
                    <MapPin size={18} className="text-primary" />
                    <span className="line-clamp-2">{dbUser.address}</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 pt-4">
                <Dialog open={isEditDialogOpen} onOpenChange={(open) => {
                  setIsEditDialogOpen(open);
                  if (!open) setIsSavedSuccess(false);
                }}>
                  <DialogTrigger asChild>
                    <Button variant="outline" className="w-full rounded-full h-12 font-bold uppercase text-[10px] tracking-widest">
                      <Edit2 className="mr-2 h-4 w-4" />
                      Edit Details
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="w-[calc(100vw-1.5rem)] max-w-md max-h-[88dvh] overflow-y-auto rounded-[2rem] sm:rounded-[2.5rem] p-5 sm:p-6">
                    <DialogHeader>
                      <DialogTitle className="font-headline uppercase">Update Profile</DialogTitle>
                      <DialogDescription>
                        Maintain your contact info so buyers and sellers can reach you.
                      </DialogDescription>
                    </DialogHeader>
                    <Form {...form}>
                      <form onSubmit={form.handleSubmit(onProfileSubmit)} className="space-y-4 sm:space-y-5 py-2 sm:py-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="firstName"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-[10px] uppercase font-bold tracking-widest">First Name</FormLabel>
                                <FormControl>
                                  <Input placeholder="John" className="rounded-xl min-h-[44px] h-11 text-base sm:text-sm" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="lastName"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-[10px] uppercase font-bold tracking-widest">Last Name</FormLabel>
                                <FormControl>
                                  <Input placeholder="" className="rounded-xl min-h-[44px] h-11 text-base sm:text-sm" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        {/* Phone Number Field */}
                        <FormField
                          control={form.control}
                          name="phoneNumber"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-[10px] uppercase font-bold tracking-widest">Phone Number</FormLabel>
                              <FormControl>
                                <Input placeholder="+91 " className="rounded-xl min-h-[44px] h-11 text-base sm:text-sm" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* Email Address Field with Real-Time Validation & Duplicate Check */}
                        <FormField
                          control={form.control}
                          name="email"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-[10px] uppercase font-bold tracking-widest">Email Address</FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Input 
                                    type="email"
                                    placeholder="" 
                                    className={cn(
                                      "rounded-xl min-h-[44px] h-11 pr-10 bg-background text-base sm:text-sm font-medium",
                                      emailStatus === 'invalid' && "border-rose-500/70 focus-visible:ring-rose-500/20"
                                    )} 
                                    {...field} 
                                  />
                                  <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                                    {emailStatus === 'checking' && (
                                      <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                    )}
                                    {emailStatus === 'valid' && (
                                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                    )}
                                    {emailStatus === 'invalid' && (
                                      <AlertCircle className="h-4 w-4 text-rose-500" />
                                    )}
                                  </div>
                                </div>
                              </FormControl>

                              {/* Only show error message when not valid (no green text when valid) */}
                              {emailStatus === 'invalid' && emailFeedback && (
                                <p className="text-xs sm:text-sm leading-relaxed text-rose-500 font-medium flex items-start gap-1.5 mt-1.5">
                                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                                  <span>{emailFeedback}</span>
                                </p>
                              )}

                              {typoSuggestion && (
                                <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-xs sm:text-sm text-amber-500 bg-amber-500/10 border border-amber-500/20 px-3 py-2 rounded-xl">
                                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                                  <span>Did you mean </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      form.setValue('email', typoSuggestion, { shouldValidate: true });
                                    }}
                                    className="font-bold underline hover:text-amber-400 min-h-[28px]"
                                  >
                                    {typoSuggestion}
                                  </button>
                                  <span>?</span>
                                </div>
                              )}
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* Full Address Field */}
                        <FormField
                          control={form.control}
                          name="address"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-[10px] uppercase font-bold tracking-widest">Full Address</FormLabel>
                              <FormControl>
                                <Input placeholder="H.No, Street, Area, City" className="rounded-xl min-h-[44px] h-11 text-base sm:text-sm" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {/* Save Profile Action Footer */}
                        <DialogFooter className="pt-4">
                          <Button 
                            type="submit" 
                            disabled={isSubmitting || isSavedSuccess || emailStatus === 'checking' || emailStatus === 'invalid' || !isEmailAvailable}
                            className={cn(
                              "w-full rounded-full h-12 font-black uppercase text-xs transition-all duration-300",
                              isSavedSuccess && "bg-emerald-600 hover:bg-emerald-600 text-white shadow-lg shadow-emerald-600/25"
                            )}
                          >
                            {isSavedSuccess ? (
                              <div className="flex items-center justify-center gap-2 text-white font-black animate-in zoom-in-75 duration-200">
                                <CheckCircle2 className="h-5 w-5 text-white" />
                                <span>Saved</span>
                              </div>
                            ) : isSubmitting ? (
                              <div className="flex items-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>Saving Profile...</span>
                              </div>
                            ) : (
                              'Save Profile'
                            )}
                          </Button>
                        </DialogFooter>
                      </form>
                    </Form>
                  </DialogContent>
                </Dialog>

                <Button variant="default" className="w-full rounded-full h-12 font-black uppercase text-[10px] tracking-widest shadow-lg" asChild>
                  <Link href="/properties/new">
                    <PlusCircle className="mr-2 h-4 w-4" />
                    New Listing
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Property History & Wishlist Feed */}
        <div className="lg:col-span-3">
          <div className="mb-6 sm:mb-8 flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <History className="h-6 w-6 sm:h-8 sm:w-8 text-primary" />
              <h2 className="font-headline text-2xl sm:text-4xl font-black uppercase tracking-tight">Account Dashboard</h2>
            </div>
            {wishlist.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('wishlist')}
                className="flex items-center gap-2 text-xs font-bold text-rose-500 bg-rose-500/10 hover:bg-rose-500/20 px-3.5 py-1.5 rounded-full border border-rose-500/20 transition-all cursor-pointer"
              >
                <Heart size={14} className="fill-rose-500" />
                <span>{wishlist.length} Saved in Wishlist</span>
              </button>
            )}
          </div>

          <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as any)} className="w-full">
            <TabsList className="mb-6 sm:mb-10 grid w-full max-w-2xl grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-0 bg-muted/50 p-1.5 rounded-2xl h-auto">
              <TabsTrigger value="rentals" className="rounded-xl data-[state=active]:bg-background uppercase text-[10px] font-black tracking-widest h-10 truncate px-2">
                Rentals ({rentals?.length || 0})
              </TabsTrigger>
              <TabsTrigger value="sales" className="rounded-xl data-[state=active]:bg-background uppercase text-[10px] font-black tracking-widest h-10 truncate px-2">
                Sales ({sales?.length || 0})
              </TabsTrigger>
              <TabsTrigger value="wishlist" className="rounded-xl data-[state=active]:bg-background data-[state=active]:text-rose-500 uppercase text-[10px] font-black tracking-widest h-10 flex items-center justify-center gap-1.5 truncate px-2">
                <Heart size={12} className={activeTab === 'wishlist' ? "fill-rose-500 text-rose-500" : ""} />
                Wishlist ({wishlist?.length || 0})
              </TabsTrigger>
              <TabsTrigger value="settings" className="rounded-xl data-[state=active]:bg-background uppercase text-[10px] font-black tracking-widest h-10 flex items-center justify-center gap-1.5 truncate px-2">
                <Settings size={12} className="text-primary" />
                Settings
              </TabsTrigger>
            </TabsList>

            <TabsContent value="rentals" className="animate-in fade-in slide-in-from-bottom-2">
              {isRentalsLoading ? (
                <div className="flex justify-center py-20"><Loader className="animate-spin h-10 w-10 text-primary" /></div>
              ) : rentals && rentals.length > 0 ? (
                <div className="grid grid-cols-1 gap-6 sm:gap-8 md:grid-cols-2">
                  {rentals.map((property) => (
                    <div key={property.id} className="relative group/listing">
                      <PropertyCard property={property} />
                      <Button
                        variant="destructive"
                        size="icon"
                        onClick={() => handleDeleteProperty(property)}
                        className="absolute top-4 left-4 z-20 h-9 w-9 sm:h-10 sm:w-10 rounded-full shadow-lg opacity-90 sm:opacity-0 group-hover/listing:opacity-100 transition-opacity duration-300"
                        title="Delete Listing"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-[2rem] sm:rounded-[2.5rem] border-2 border-dashed py-16 sm:py-24 text-center text-muted-foreground bg-muted/10 p-4">
                  <Home className="mb-4 h-12 w-12 sm:h-16 sm:w-16 opacity-10" />
                  <p className="text-lg sm:text-xl font-bold uppercase tracking-tight text-foreground">No Rental Listings</p>
                  <p className="mt-1 text-xs sm:text-sm">You haven't posted any properties for rent yet.</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="sales" className="animate-in fade-in slide-in-from-bottom-2">
              {isSalesLoading ? (
                <div className="flex justify-center py-20"><Loader className="animate-spin h-10 w-10 text-primary" /></div>
              ) : sales && sales.length > 0 ? (
                <div className="grid grid-cols-1 gap-6 sm:gap-8 md:grid-cols-2">
                  {sales.map((property) => (
                    <div key={property.id} className="relative group/listing">
                      <PropertyCard property={property} />
                      <Button
                        variant="destructive"
                        size="icon"
                        onClick={() => handleDeleteProperty(property)}
                        className="absolute top-4 left-4 z-20 h-9 w-9 sm:h-10 sm:w-10 rounded-full shadow-lg opacity-90 sm:opacity-0 group-hover/listing:opacity-100 transition-opacity duration-300"
                        title="Delete Listing"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-[2rem] sm:rounded-[2.5rem] border-2 border-dashed py-16 sm:py-24 text-center text-muted-foreground bg-muted/10 p-4">
                  <Building className="mb-4 h-12 w-12 sm:h-16 sm:w-16 opacity-10" />
                  <p className="text-lg sm:text-xl font-bold uppercase tracking-tight text-foreground">No Properties For Sale</p>
                  <p className="mt-1 text-xs sm:text-sm">You haven't posted any properties for sale yet.</p>
                </div>
              )}
            </TabsContent>

            {/* ── WISHLIST TAB ── */}
            <TabsContent value="wishlist" className="animate-in fade-in slide-in-from-bottom-2">
              {isWishlistLoading ? (
                <div className="flex justify-center py-20">
                  <Loader className="animate-spin h-10 w-10 text-primary" />
                </div>
              ) : wishlistProperties && wishlistProperties.length > 0 ? (
                <div className="grid grid-cols-1 gap-6 sm:gap-8 md:grid-cols-2">
                  {wishlistProperties.map((property) => (
                    <div key={property.id || property.propertyId} className="relative group/listing">
                      <PropertyCard property={property} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-[2rem] sm:rounded-[2.5rem] border-2 border-dashed py-16 sm:py-24 text-center text-muted-foreground bg-muted/10 p-4">
                  <div className="mb-4 h-16 w-16 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-500">
                    <Heart className="h-8 w-8 stroke-[2]" />
                  </div>
                  <p className="text-lg sm:text-xl font-bold uppercase tracking-tight text-foreground">Your Wishlist is Empty</p>
                  <p className="mt-1 text-xs sm:text-sm max-w-sm">Tap the heart icon on the top right corner of any property card to save your favorite listings here.</p>
                  <Button asChild className="mt-6 rounded-full px-8 font-black uppercase text-xs">
                    <Link href="/">Explore Properties</Link>
                  </Button>
                </div>
              )}
            </TabsContent>

            {/* ── SETTINGS TAB ── */}
            <TabsContent value="settings" className="animate-in fade-in slide-in-from-bottom-2 space-y-6">
              {/* Notification Preferences Card */}
              <Card className="rounded-3xl border border-border/60 shadow-lg overflow-hidden">
                <CardHeader className="bg-muted/30 p-5 sm:p-7 pb-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-2xl bg-primary/10 text-primary shrink-0">
                        <Bell className="h-5 w-5" />
                      </div>
                      <div>
                        <CardTitle className="text-base sm:text-lg font-black uppercase tracking-tight text-foreground">
                          Alerts &amp; Device Notifications
                        </CardTitle>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Manage device push notifications for price drops and special add-on perks
                        </p>
                      </div>
                    </div>
                    <span className={cn(
                      "self-start sm:self-auto px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border",
                      hasPushPermission
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                        : "bg-muted text-muted-foreground border-border/50"
                    )}>
                      {hasPushPermission ? '● Alerts Active' : '○ Alerts Muted'}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="p-5 sm:p-7 space-y-6">
                  {/* Push Notification Simple Switch Box */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-muted/20 border border-border/40">
                    <div className="space-y-1.5 max-w-lg">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-sm text-foreground">
                          Price Drops &amp; Add-on Perks Alerts
                        </h4>
                        {hasPushPermission && (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                            ON
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {hasPushPermission
                          ? "You are receiving direct device alerts when properties in your area drop in price or offer free add-on perks (modular kitchens, zero brokerage, etc.)."
                          : "Notifications are currently turned off. Turn them on to receive instant browser alerts when properties drop in price."}
                      </p>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      {hasPushPermission ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={disableNotifications}
                          className="rounded-full h-10 px-5 text-xs font-bold text-destructive hover:bg-destructive/10 border-destructive/30 transition-colors"
                        >
                          <BellOff className="h-4 w-4 mr-1.5" />
                          Mute Notifications
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          onClick={requestPushPermission}
                          className="rounded-full h-10 px-6 text-xs font-black uppercase tracking-wider bg-primary hover:bg-primary/90 text-primary-foreground shadow-md transition-transform hover:scale-105"
                        >
                          <Bell className="h-4 w-4 mr-1.5" />
                          Allow Notifications
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Summary Controls Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Deal Alerts Status */}
                    <div className="p-4 sm:p-5 rounded-2xl bg-card border border-border/50 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Local Deals In Your Hub</span>
                        <span className="text-xs font-black text-primary bg-primary/10 px-2 py-0.5 rounded-full">{notifications.length} Active Deals</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {unreadCount > 0 ? `You have ${unreadCount} unread deal alerts in your notification center.` : 'All alerts have been reviewed.'}
                      </p>
                      {unreadCount > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={markAllAsRead}
                          className="h-8 px-3 text-[11px] font-bold text-primary hover:bg-primary/10 rounded-lg -ml-2"
                        >
                          Mark all as read
                        </Button>
                      )}
                    </div>

                    {/* Starting Preferences Reset */}
                    <div className="p-4 sm:p-5 rounded-2xl bg-card border border-border/50 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Starting Preferences</span>
                        <span className="text-xs font-black text-foreground">Goal &amp; GPS</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Reset your primary purpose (Buy/Rent/Sell) or re-run the starting setup anytime.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (typeof window !== 'undefined') {
                            window.dispatchEvent(new CustomEvent('open_welcome_onboarding'));
                          }
                        }}
                        className="h-8 px-3 text-[11px] font-bold rounded-lg"
                      >
                        <Sparkles className="h-3.5 w-3.5 mr-1 text-primary" />
                        Re-run Starting Setup
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Personal Details & Account Info Card */}
              <Card className="rounded-3xl border border-border/60 shadow-lg overflow-hidden">
                <CardHeader className="bg-muted/30 p-5 sm:p-7 pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-2xl bg-primary/10 text-primary shrink-0">
                        <UserIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <CardTitle className="text-base sm:text-lg font-black uppercase tracking-tight text-foreground">
                          Account Information
                        </CardTitle>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Personal and contact details associated with your profile
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditDialogOpen(true)}
                      className="rounded-full text-xs font-bold uppercase tracking-wider"
                    >
                      <Edit2 className="h-3.5 w-3.5 mr-1" /> Edit
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="p-5 sm:p-7">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div className="p-3.5 rounded-xl bg-muted/20 border border-border/30">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">Full Name</span>
                      <span className="font-bold text-foreground mt-0.5 block">{displayName}</span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-muted/20 border border-border/30">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">Email Address</span>
                      <span className="font-bold text-foreground mt-0.5 block">{user.email || 'Not provided'}</span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-muted/20 border border-border/30">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">Phone Number</span>
                      <span className="font-bold text-foreground mt-0.5 block">{dbUser?.phoneNumber || user.phoneNumber || 'Not provided'}</span>
                    </div>
                    <div className="p-3.5 rounded-xl bg-muted/20 border border-border/30">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">Address</span>
                      <span className="font-bold text-foreground mt-0.5 block">{dbUser?.address || 'Not provided'}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
