'use client';

/**
 * @fileOverview MY PROFILE PAGE
 * User dashboard to manage personal details and property history.
 * 
 * ERROR FIXES:
 * - Resolved hydration mismatch on 'creationTime' by guarding with 'mounted' state.
 * - Centralized component imports.
 */

import { useState, useEffect } from 'react';
import { useUser, useFirestore, useCollection, useDoc, useMemoFirebase } from '@/firebase';
import { collection, query, where, doc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PropertyCard } from '@/components/property/property-card';
import { Loader, Calendar, Building, Home, PlusCircle, History, Edit2, Phone, MapPin } from 'lucide-react';
import Link from 'next/link';
import type { Property } from '@/lib/types';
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

const profileSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  phoneNumber: z.string().optional(),
  address: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export default function MyProfilePage() {
  const { user, isUserLoading } = useUser();
  const firestore = useFirestore();
  const { toast } = useToast();
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const userDocRef = useMemoFirebase(() => {
    if (!firestore || !user?.uid) return null;
    return doc(firestore, 'users', user.uid);
  }, [firestore, user?.uid]);
  const { data: dbUser, isLoading: isDbUserLoading } = useDoc(userDocRef);

  const rentalQuery = useMemoFirebase(() => {
    if (!firestore || !user?.uid) return null;
    return query(collection(firestore, 'rental_properties'), where('ownerId', '==', user.uid));
  }, [firestore, user?.uid]);
  const { data: rentals, isLoading: isRentalsLoading } = useCollection<Property>(rentalQuery);

  const saleQuery = useMemoFirebase(() => {
    if (!firestore || !user?.uid) return null;
    return query(collection(firestore, 'sale_properties'), where('ownerId', '==', user.uid));
  }, [firestore, user?.uid]);
  const { data: sales, isLoading: isSalesLoading } = useCollection<Property>(saleQuery);

  const displayName = dbUser?.name || user?.displayName || 'User';
  const names = displayName.split(' ');
  const defaultFirstName = names[0] || '';
  const defaultLastName = names.slice(1).join(' ') || '';

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: defaultFirstName,
      lastName: defaultLastName,
      phoneNumber: dbUser?.phoneNumber || '',
      address: dbUser?.address || '',
    },
  });

  useEffect(() => {
    if (dbUser) {
      const dbNames = (dbUser.name || '').split(' ');
      form.reset({
        firstName: dbNames[0] || '',
        lastName: dbNames.slice(1).join(' ') || '',
        phoneNumber: dbUser.phoneNumber || '',
        address: dbUser.address || '',
      });
    }
  }, [dbUser, form]);

  const onProfileSubmit = (data: ProfileFormValues) => {
    if (!firestore || !user?.uid || !userDocRef) return;

    const fullName = `${data.firstName} ${data.lastName}`.trim();
    
    setDocumentNonBlocking(userDocRef, {
      id: user.uid,
      name: fullName,
      phoneNumber: data.phoneNumber || '',
      address: data.address || '',
      updatedAt: new Date().toISOString(),
    }, { merge: true });

    setIsEditDialogOpen(false);
    toast({
      title: "Profile Updated",
      description: "Your details have been updated successfully.",
    });
  };

  if (isUserLoading || isDbUserLoading || !mounted) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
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
    <div className="container mx-auto max-w-6xl px-4 py-16">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-4">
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
                <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
                  <DialogTrigger asChild>
                    <Button variant="outline" className="w-full rounded-full h-12 font-bold uppercase text-[10px] tracking-widest">
                      <Edit2 className="mr-2 h-4 w-4" />
                      Edit Details
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-md rounded-[2.5rem]">
                    <DialogHeader>
                      <DialogTitle className="font-headline uppercase">Update Profile</DialogTitle>
                      <DialogDescription>
                        Maintain your contact info so buyers and sellers can reach you.
                      </DialogDescription>
                    </DialogHeader>
                    <Form {...form}>
                      <form onSubmit={form.handleSubmit(onProfileSubmit)} className="space-y-5 py-4">
                        <div className="grid grid-cols-2 gap-4">
                          <FormField
                            control={form.control}
                            name="firstName"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-[10px] uppercase font-bold tracking-widest">First Name</FormLabel>
                                <FormControl>
                                  <Input placeholder="John" className="rounded-xl" {...field} />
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
                                  <Input placeholder="Doe" className="rounded-xl" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>
                        <FormField
                          control={form.control}
                          name="phoneNumber"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-[10px] uppercase font-bold tracking-widest">Phone Number</FormLabel>
                              <FormControl>
                                <Input placeholder="+91 98765 43210" className="rounded-xl" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="address"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-[10px] uppercase font-bold tracking-widest">Full Address</FormLabel>
                              <FormControl>
                                <Input placeholder="H.No, Street, Area, City" className="rounded-xl" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <DialogFooter className="pt-4">
                          <Button type="submit" className="w-full rounded-full h-12 font-black uppercase text-xs">Save Profile</Button>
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

        {/* Property History Feed */}
        <div className="lg:col-span-3">
          <div className="mb-8 flex items-center gap-3">
            <History className="h-8 w-8 text-primary" />
            <h2 className="font-headline text-4xl font-black uppercase tracking-tight">Listing History</h2>
          </div>

          <Tabs defaultValue="rentals" className="w-full">
            <TabsList className="mb-10 grid w-full max-w-md grid-cols-2 bg-muted/50 p-1 rounded-2xl">
              <TabsTrigger value="rentals" className="rounded-xl data-[state=active]:bg-background uppercase text-[10px] font-black tracking-widest h-10">Rentals ({rentals?.length || 0})</TabsTrigger>
              <TabsTrigger value="sales" className="rounded-xl data-[state=active]:bg-background uppercase text-[10px] font-black tracking-widest h-10">Sales ({sales?.length || 0})</TabsTrigger>
            </TabsList>

            <TabsContent value="rentals" className="animate-in fade-in slide-in-from-bottom-2">
              {isRentalsLoading ? (
                <div className="flex justify-center py-20"><Loader className="animate-spin h-10 w-10 text-primary" /></div>
              ) : rentals && rentals.length > 0 ? (
                <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                  {rentals.map((property) => (
                    <PropertyCard key={property.id} property={property} />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-[2.5rem] border-2 border-dashed py-24 text-center text-muted-foreground bg-muted/10">
                  <Home className="mb-4 h-16 w-16 opacity-10" />
                  <p className="text-xl font-bold uppercase tracking-tight text-foreground">No Rental Listings</p>
                  <p className="mt-1">You haven't posted any properties for rent yet.</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="sales" className="animate-in fade-in slide-in-from-bottom-2">
              {isSalesLoading ? (
                <div className="flex justify-center py-20"><Loader className="animate-spin h-10 w-10 text-primary" /></div>
              ) : sales && sales.length > 0 ? (
                <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                  {sales.map((property) => (
                    <PropertyCard key={property.id} property={property} />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-[2.5rem] border-2 border-dashed py-24 text-center text-muted-foreground bg-muted/10">
                  <Building className="mb-4 h-16 w-16 opacity-10" />
                  <p className="text-xl font-bold uppercase tracking-tight text-foreground">No Properties For Sale</p>
                  <p className="mt-1">You haven't posted any properties for sale yet.</p>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
