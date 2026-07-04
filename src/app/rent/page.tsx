'use client';

/**
 * @fileOverview RENT PAGE
 * Dedicated portal for searching rental properties.
 * 
 * CORE FEATURES:
 * - DEDICATED QUERY: Fetches strictly from 'rental_properties'.
 * - RENT FILTERS: Optimized SearchFilters with Rent mode defaults.
 * - CURVED UI: Highly rounded card aesthetics consistent with Buy page.
 */

import { useMemo, useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, where } from 'firebase/firestore';
import { Loader, PlusCircle, Home as HomeIcon, XCircle } from 'lucide-react';
import { PropertyCard } from '@/components/property/property-card';
import { SearchFilters } from '@/components/property/search-filters';
import { useSearchParams } from 'next/navigation';
import type { Property } from '@/lib/types';
import Loading from '@/app/loading';

/**
 * Rent content logic with search param hydration safety.
 */
function RentContent() {
  const firestore = useFirestore();
  const searchParams = useSearchParams();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // DATABASE: Query rental properties specifically
  const rentalQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'rental_properties'), where('status', '==', 'available'), orderBy('createdAt', 'desc'));
  }, [firestore]);

  const { data: rentalProperties, isLoading } = useCollection<Property>(rentalQuery);

  // Sync state with URL
  const locationFilter = mounted ? (searchParams.get('location')?.toLowerCase() || '') : '';
  const typesFilter = mounted ? (searchParams.get('types')?.split(',') || []) : [];
  const maxPriceFilter = mounted ? (searchParams.get('maxPrice') ? parseInt(searchParams.get('maxPrice')!) : null) : null;

  const filteredProperties = useMemo(() => {
    if (!rentalProperties) return [];
    return rentalProperties.filter((property) => {
      const matchesLocation = !locationFilter || (property.addressString || '').toLowerCase().includes(locationFilter);
      const matchesType = typesFilter.length === 0 || typesFilter.includes(property.registrationType);
      let matchesPrice = true;
      if (maxPriceFilter !== null && (property as any).monthlyRent) {
          matchesPrice = (property as any).monthlyRent <= maxPriceFilter;
      }
      return matchesLocation && matchesType && matchesPrice;
    });
  }, [rentalProperties, locationFilter, typesFilter, maxPriceFilter]);

  const isFiltered = locationFilter || typesFilter.length > 0 || (maxPriceFilter !== null && maxPriceFilter < 400000);

  if (!mounted) return null;

  return (
    <div className="container mx-auto px-4 py-16 md:py-24">
      {/* Header & Listing CTA */}
      <div className="mb-14 flex flex-col items-start justify-between gap-6 border-b border-border/50 pb-10 sm:flex-row sm:items-end">
        <div className="space-y-3">
          <Badge className="bg-accent text-accent-foreground font-black px-4 py-1.5 uppercase text-[10px] tracking-widest">Premium Rentals</Badge>
          <h1 className="font-headline text-5xl font-black tracking-tighter md:text-6xl uppercase leading-none">
            Find Your <span className="text-accent">Rental Home</span>
          </h1>
          <p className="text-xl text-muted-foreground font-medium">Discover verified homes for rent across top neighborhoods.</p>
        </div>
        <Button asChild size="lg" className="rounded-full h-16 px-10 shadow-2xl transition-all hover:scale-105 bg-primary text-primary-foreground font-black uppercase tracking-widest text-xs">
          <Link href="/properties/new">
            <PlusCircle className="mr-3 h-6 w-6" /> 
            List Property
          </Link>
        </Button>
      </div>

      {/* Global Filter Portal */}
      <div className="mb-16 w-full max-w-4xl mx-auto">
        <SearchFilters />
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center"><Loader className="h-10 w-10 animate-spin text-primary" /></div>
      ) : filteredProperties.length > 0 ? (
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-3">
          {filteredProperties.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-[3rem] border-2 border-dashed border-muted-foreground/30 bg-muted/10 py-32 text-center shadow-inner">
          <div className="mb-8 flex h-24 w-24 items-center justify-center rounded-full bg-card shadow-lg">
            {isFiltered ? <XCircle className="h-12 w-12 text-destructive" /> : <HomeIcon className="h-12 w-12 text-primary" />}
          </div>
          <h3 className="font-headline text-3xl font-black uppercase tracking-tight">
            {isFiltered ? 'No Matches Found' : 'No Rentals Available'}
          </h3>
          <p className="mt-3 text-muted-foreground max-w-sm mx-auto font-medium">
            We couldn't find any rental listings matching your current criteria. Try adjusting your budget or search area.
          </p>
          <Button asChild variant="outline" className="mt-10 rounded-full h-14 px-10 font-black uppercase tracking-widest text-xs shadow-md" size="lg">
            <Link href={isFiltered ? '/rent' : '/properties/new'}>
              {isFiltered ? 'Clear Filters' : 'List New Property'}
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}

/**
 * Main Rent Page Export
 */
export default function RentPage() {
  return (
    <Suspense fallback={<Loading />}>
      <RentContent />
    </Suspense>
  );
}

// Internal Local Helper for the page
function Badge({ className, children }: { className?: string, children: React.ReactNode }) {
    return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 ${className}`}>{children}</span>
}
