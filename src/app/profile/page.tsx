
'use client';

import { useState, useEffect } from 'react';
import { useUser, useFirestore, useCollection, useDoc, useMemoFirebase } from '@/firebase';
import { collection, query, where, doc } from 'firebase/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PropertyCard } from '@/components/property-card';
import { Loader, User, Mail, Calendar, Building, Home, PlusCircle, History, Edit2, Phone, MapPin } from 'lucide-react';
import Link from 'next/link';
import { users as mockUsers } from '@/lib/data';
import { PlaceHolderImages } from '@/lib/placeholder-images';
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

  // Fetch Firestore user doc
  const userDocRef = useMemoFirebase(() => {
    if (!firestore || !user?.uid) return null;
    return doc(firestore, 'users', user.uid);
  }, [firestore, user?.uid]);
  const { data: dbUser, isLoading: isDbUserLoading } = useDoc(userDocRef);

  // Fetch My Rental Listings
  const rentalQuery = useMemoFirebase(() => {
    if (!firestore || !user?.uid) return null;
    return query(collection(firestore, 'rental_properties'), where('ownerId', '==', user.uid));
  }, [firestore, user?.uid]);
  const { data: rentals, isLoading: isRentalsLoading } = useCollection<Property>(rentalQuery);

  // Fetch My Sale Listings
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

  // Update form default values when dbUser loads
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
    
    // Use setDocumentNonBlocking with merge: true to satisfy rules and handle missing docs.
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

  if (isUserLoading || isDbUserLoading) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] flex-col items-center justify-center gap-4">
        <h2 className="text-2xl font-bold">Please sign in to view your profile</h2>
        <Button asChild>
          <Link href="/login">Sign In</Link>
        </Button>
      </div>
    );
  }

  // Fallback to mock user if not in DB yet
  const mockUser = mockUsers.find(u => u.userId === user.uid);
  const email = user.email || dbUser?.email || mockUser?.email;
  const avatarUrl = dbUser?.avatarId ? PlaceHolderImages.find(p => p.id === dbUser.avatarId)?.imageUrl : user.photoURL;

  return (
    <div className="container mx-auto max-w-6xl px-4 py-12">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-4">
        {/* Profile Sidebar */}
        <div className="lg:col-span-1">
          <Card className="sticky top-20">
            <CardHeader className="text-center relative">
              <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="ghost" size="icon" className="absolute top-2 right-2 h-8 w-8">
                    <Edit2 className="h-4 w-4" />
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>Edit Profile</DialogTitle>
                    <DialogDescription>
                      Update your personal information below.
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(onProfileSubmit)} className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name="firstName"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>First Name</FormLabel>
                              <FormControl>
                                <Input placeholder="First name" {...field} />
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
                              <FormLabel>Last Name</FormLabel>
                              <FormControl>
                                <Input placeholder="Last name" {...field} />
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
                            <FormLabel>Phone Number</FormLabel>
                            <FormControl>
                              <Input placeholder="e.g., +91 98765 43210" {...field} />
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
                            <FormLabel>Address</FormLabel>
                            <FormControl>
                              <Input placeholder="Enter your full address" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <DialogFooter>
                        <Button type="submit">Save Changes</Button>
                      </DialogFooter>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>

              <div className="flex justify-center mb-4">
                <Avatar className="h-24 w-24 border-4 border-primary/10">
                  <AvatarImage src={avatarUrl || ''} />
                  <AvatarFallback className="text-2xl">{displayName.charAt(0)}</AvatarFallback>
                </Avatar>
              </div>
              <CardTitle className="font-headline text-xl">{displayName}</CardTitle>
              <CardDescription className="flex items-center justify-center gap-1">
                <Mail size={14} /> {email}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                  <Calendar size={16} />
                  <span>Joined {user.metadata.creationTime ? new Date(user.metadata.creationTime).toLocaleDateString() : 'Recently'}</span>
                </div>
                {dbUser?.phoneNumber && (
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <Phone size={16} />
                    <span>{dbUser.phoneNumber}</span>
                  </div>
                )}
                {dbUser?.address && (
                  <div className="flex items-center gap-3 text-sm text-muted-foreground">
                    <MapPin size={16} />
                    <span className="line-clamp-2">{dbUser.address}</span>
                  </div>
                )}
              </div>
              <Button variant="outline" className="w-full" asChild>
                <Link href="/properties/new">
                  <PlusCircle className="mr-2 h-4 w-4" />
                  List New Property
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Listings History */}
        <div className="lg:col-span-3">
          <div className="mb-6 flex items-center gap-2">
            <History className="h-6 w-6 text-primary" />
            <h2 className="font-headline text-3xl font-bold">My Property History</h2>
          </div>

          <Tabs defaultValue="rentals" className="w-full">
            <TabsList className="mb-8 grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="rentals">Rentals ({rentals?.length || 0})</TabsTrigger>
              <TabsTrigger value="sales">Sales ({sales?.length || 0})</TabsTrigger>
            </TabsList>

            <TabsContent value="rentals">
              {isRentalsLoading ? (
                <div className="flex justify-center py-12"><Loader className="animate-spin" /></div>
              ) : rentals && rentals.length > 0 ? (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {rentals.map((property) => (
                    <PropertyCard key={property.id} property={property} />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed py-12 text-center text-muted-foreground">
                  <Home className="mb-4 h-12 w-12 opacity-20" />
                  <p>You haven't listed any rental properties yet.</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="sales">
              {isSalesLoading ? (
                <div className="flex justify-center py-12"><Loader className="animate-spin" /></div>
              ) : sales && sales.length > 0 ? (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {sales.map((property) => (
                    <PropertyCard key={property.id} property={property} />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed py-12 text-center text-muted-foreground">
                  <Building className="mb-4 h-12 w-12 opacity-20" />
                  <p>You haven't listed any properties for sale yet.</p>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
