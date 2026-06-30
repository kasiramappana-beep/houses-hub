'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { Loader, PlusCircle, Home as HomeIcon } from 'lucide-react';
import { PropertyCard } from '@/components/property-card';
import type { Property } from '@/lib/types';

export default function RentPage() {
  const firestore = useFirestore();

  // Specifically query the rental_properties collection
  const rentalQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(
      collection(firestore, 'rental_properties'),
      orderBy('createdAt', 'desc')
    );
  }, [firestore]);

  const { data: rentalProperties, isLoading } = useCollection<Property>(rentalQuery);

  if (isLoading) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-12 md:py-16">
      <div className="mb-12 flex flex-col items-start justify-between gap-6 border-b pb-8 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h1 className="font-headline text-4xl font-bold tracking-tight md:text-5xl">
            Properties <span className="text-accent">For Rent</span>
          </h1>
          <p className="text-lg text-muted-foreground">
            Explore premium rental listings across Andhra Pradesh.
          </p>
        </div>
        <Button asChild size="lg" className="rounded-full px-8 shadow-lg transition-all hover:scale-105">
          <Link href="/properties/new">
            <PlusCircle className="mr-2 h-5 w-5" />
            List Your Property
          </Link>
        </Button>
      </div>

      {rentalProperties && rentalProperties.length > 0 ? (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {rentalProperties.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-muted-foreground/30 bg-muted/10 py-32 text-center">
          <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-muted/50">
            <HomeIcon className="h-10 w-10 text-muted-foreground/50" />
          </div>
          <h3 className="font-headline text-2xl font-bold">No Rental Properties Found</h3>
          <p className="mt-2 max-w-sm text-muted-foreground">
            We couldn't find any properties listed for rent right now. Be the first to list one!
          </p>
          <Button asChild variant="outline" className="mt-8 rounded-full px-8" size="lg">
            <Link href="/properties/new">Get Started Now</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
