'use client';

import { useParams } from 'next/navigation';
import { useFirestore, useCollection, useDoc, useMemoFirebase } from '@/firebase';
import { collection, query, where, doc } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PropertyCard } from '@/components/property/property-card';
import { Loader, User, Home, Building, ShieldCheck } from 'lucide-react';
import type { Property } from '@/lib/types';

export default function PublicProfilePage() {
  const params = useParams();
  const userId = params.id as string;
  const firestore = useFirestore();

  const userDocRef = useMemoFirebase(() => {
    if (!firestore || !userId) return null;
    return doc(firestore, 'users', userId);
  }, [firestore, userId]);
  const { data: dbUser, isLoading: isDbUserLoading } = useDoc(userDocRef);

  const rentalQuery = useMemoFirebase(() => {
    if (!firestore || !userId) return null;
    return query(collection(firestore, 'rental_properties'), where('ownerId', '==', userId));
  }, [firestore, userId]);
  const { data: rentals, isLoading: isRentalsLoading } = useCollection<Property>(rentalQuery);

  const saleQuery = useMemoFirebase(() => {
    if (!firestore || !userId) return null;
    return query(collection(firestore, 'sale_properties'), where('ownerId', '==', userId));
  }, [firestore, userId]);
  const { data: sales, isLoading: isSalesLoading } = useCollection<Property>(saleQuery);

  if (isDbUserLoading) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const displayName = dbUser?.name || 'Property Owner';

  return (
    <div className="container mx-auto max-w-6xl px-4 py-12">
      <div className="flex flex-col items-center gap-6 mb-12 text-center md:flex-row md:text-left">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <h1 className="font-headline text-4xl font-bold">{displayName}</h1>
            <span title="Verified Member">
              <ShieldCheck className="text-primary h-6 w-6" />
            </span>
          </div>
          <p className="text-muted-foreground text-lg flex items-center gap-2 justify-center md:justify-start">
             <User size={18} /> Professional Owner / Landlord
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-4">
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle className="font-headline text-xl">About</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
               <p className="text-sm italic text-muted-foreground">
                 "Committed to providing high-quality living spaces and transparent property transactions."
               </p>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-3">
          <h2 className="font-headline text-2xl font-bold mb-6 flex items-center gap-2">
             Active Listings by {displayName.split(' ')[0]}
          </h2>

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
                  <p>No active rental listings available.</p>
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
                  <p>No active properties for sale.</p>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
