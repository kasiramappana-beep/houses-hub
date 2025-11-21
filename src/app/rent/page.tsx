
'use client';

import { properties } from '@/lib/data';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useUser } from '@/firebase';
import { Loader, PlusCircle } from 'lucide-react';
import { PropertyCard } from '@/components/property-card';
import type { Property } from '@/lib/types';

export default function RentPage() {
  const { isUserLoading } = useUser();

  const rentalProperties = properties.filter(
    (property): property is Property & { listingType: 'rental' } => property.listingType === 'rental'
  );

  if (isUserLoading) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-12 md:py-16">
      <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-headline text-4xl font-bold">For Rent</h1>
          <p className="mt-2 text-lg text-muted-foreground">
            Browse through our available rental properties.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/properties/new">
            <PlusCircle className="mr-2 h-5 w-5" />
            List a New Property
          </Link>
        </Button>
      </div>
      {rentalProperties.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rentalProperties.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/50 bg-muted/20 py-24 text-center">
          <h3 className="font-headline text-2xl font-bold">No Rentals Available</h3>
          <p className="mt-2 text-muted-foreground">
            There are currently no properties available for rent.
          </p>
        </div>
      )}
    </div>
  );
}
