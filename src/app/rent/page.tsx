'use client';

/**
 * @fileOverview RENT PAGE
 * This file serves as the dedicated portal for RENTAL properties.
 * Features:
 * - Dedicated filtering for 'rental_properties'.
 * - Budget slider optimized for monthly rental ranges (0 - 4 Lakhs).
 * - Highly curved property cards for visual consistency.
 */

import { useMemo, useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { Loader, PlusCircle, Home as HomeIcon, XCircle } from 'lucide-react';
import { PropertyCard } from '@/components/property/property-card';
import { SearchFilters } from '@/components/property/search-filters';
import { useSearchParams } from 'next/navigation';
import type { Property } from '@/lib/types';

export default function RentPage() {
  const firestore = useFirestore();
  const searchParams = useSearchParams();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // DATABASE: Strictly fetching properties for RENT
  const rentalQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'rental_properties'), orderBy('createdAt', 'desc'));
  }, [firestore]);

  const { data: rentalProperties, isLoading } = useCollection<Property>(rentalQuery);

  // Extraction of search parameters for the Rent page
  const locationFilter = mounted ? (searchParams.get('location')?.toLowerCase() || '') : '';
  const typesFilter = mounted ? (searchParams.get('types')?.split(',') || []) : [];
  const maxPriceFilter = mounted ? (searchParams.get('maxPrice') ? parseInt(searchParams.get('maxPrice')!) : null) : null;

  // Filtering logic specific to rentals
  const filteredProperties = useMemo(() => {
    if (!rentalProperties) return [];
    return rentalProperties.filter((property) => {
      const matchesLocation = !locationFilter || property.location.toLowerCase().includes(locationFilter);
      const matchesType = typesFilter.length === 0 || typesFilter.includes((property as any).bhkType);
      
      let matchesPrice = true;
      if (maxPriceFilter !== null) {
        matchesPrice = (property as any).monthlyRent <= maxPriceFilter;
      }
      return matchesLocation && matchesType && matchesPrice;
    });
  }, [rentalProperties, locationFilter, typesFilter, maxPriceFilter]);

  const isFiltered = locationFilter || typesFilter.length > 0 || maxPriceFilter !== null;

  if (isLoading || !mounted) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-12 md:py-16">
      {/* Page Header */}
      <div className="mb-12 flex flex-col items-start justify-between gap-6 border-b pb-8 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <h1 className="font-headline text-4xl font-bold tracking-tight md:text-5xl">
            Properties <span className="text-accent">For Rent</span>
          </h1>
          <p className="text-lg text-muted-foreground">Find the perfect rental home in Andhra Pradesh.</p>
        </div>
        <Button asChild size="lg" className="rounded-full px-8 shadow-lg transition-all hover:scale-105">
          <Link href="/properties/new">
            <PlusCircle className="mr-2 h-5 w-5" /> 
            List Your Property
          </Link>
        </Button>
      </div>

      {/* RENT SEARCH FILTERS: Automatically defaults to 'rent' mode */}
      <div className="mb-12 w-full max-w-4xl mx-auto">
        <SearchFilters />
      </div>

      {/* RENTAL LISTINGS: Highly curved (rounded-[2.5rem]) design */}
      {filteredProperties.length > 0 ? (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filteredProperties.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-[2.5rem] border-2 border-dashed border-muted-foreground/30 bg-muted/10 py-32 text-center">
          <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-muted/50">
            {isFiltered ? <XCircle className="h-10 w-10" /> : <HomeIcon className="h-10 w-10" />}
          </div>
          <h3 className="font-headline text-2xl font-bold">
            {isFiltered ? 'No Matches Found' : 'No Rental Properties Found'}
          </h3>
          <p className="mt-2 text-muted-foreground max-w-xs mx-auto">
            Try adjusting your filters or search in a different area.
          </p>
          <Button asChild variant="outline" className="mt-8 rounded-full px-8" size="lg">
            <Link href={isFiltered ? '/rent' : '/properties/new'}>
              {isFiltered ? 'Clear Filters' : 'Get Started Now'}
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
