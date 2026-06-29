'use client';

import { useMemo, useState, useEffect } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { PropertyCard } from '@/components/property-card';
import { SearchFilters } from '@/components/search-filters';
import { Button } from '@/components/ui/button';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import Image from 'next/image';
import Link from 'next/link';
import { Loader } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import type { Property } from '@/lib/types';

export default function Home() {
  const searchParams = useSearchParams();
  const firestore = useFirestore();

  const locationFilter = searchParams.get('location')?.toLowerCase() || '';
  const typesFilter = searchParams.get('types')?.split(',') || [];

  // Hero Slider State
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const heroImages = useMemo(() => [
    PlaceHolderImages.find(p => p.id === 'hero'),
    PlaceHolderImages.find(p => p.id === 'property-2-main'),
    PlaceHolderImages.find(p => p.id === 'property-4-main'),
  ].filter(Boolean), []);

  useEffect(() => {
    if (heroImages.length === 0) return;
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % heroImages.length);
    }, 5000); // Change image every 5 seconds
    return () => clearInterval(interval);
  }, [heroImages.length]);

  const rentalQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'rental_properties'), orderBy('createdAt', 'desc'));
  }, [firestore]);

  const saleQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'sale_properties'), orderBy('createdAt', 'desc'));
  }, [firestore]);

  const { data: rentals, isLoading: isRentalsLoading } = useCollection<Property>(rentalQuery);
  const { data: sales, isLoading: isSalesLoading } = useCollection<Property>(saleQuery);

  const allProperties = useMemo(() => {
    const combined = [...(rentals || []), ...(sales || [])];
    return combined.sort((a, b) => {
      const dateA = a.createdAt?.seconds ? a.createdAt.seconds * 1000 : new Date(a.createdAt).getTime();
      const dateB = b.createdAt?.seconds ? b.createdAt.seconds * 1000 : new Date(b.createdAt).getTime();
      return dateB - dateA;
    });
  }, [rentals, sales]);

  const filteredProperties = useMemo(() => {
    return allProperties.filter((property) => {
      const matchesLocation = !locationFilter || property.location.toLowerCase().includes(locationFilter);
      const matchesType = typesFilter.length === 0 || 
        (property.listingType === 'sale' && typesFilter.includes((property as any).propertyType)) ||
        (property.listingType === 'rental' && typesFilter.includes('flat'));

      return matchesLocation && matchesType;
    });
  }, [allProperties, locationFilter, typesFilter]);

  const displayProperties = locationFilter || typesFilter.length > 0 
    ? filteredProperties 
    : filteredProperties.slice(0, 6);

  if (isRentalsLoading || isSalesLoading) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {/* Dynamic Hero Section */}
      <section className="relative h-[60vh] w-full overflow-hidden text-white">
        {heroImages.map((image, index) => (
          <div
            key={image?.id || index}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              index === currentImageIndex ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {image && (
              <Image
                src={image.imageUrl}
                alt={image.description}
                data-ai-hint={image.imageHint}
                fill
                className="object-cover"
                priority={index === 0}
              />
            )}
            <div className="absolute inset-0 bg-black/40" />
          </div>
        ))}
        
        <div className="relative z-10 flex h-full flex-col items-center justify-center space-y-6 text-center">
          <h1 className="font-headline text-5xl font-bold md:text-7xl drop-shadow-lg">
            Find Your Next Home
          </h1>
          <p className="max-w-2xl text-lg md:text-2xl text-gray-100 drop-shadow-md">
            Discover the perfect place in Andhra Pradesh.
          </p>
          <div className="w-full max-w-4xl px-4 mt-8">
            <SearchFilters />
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-12 md:py-16">
        <div className="mb-8 flex items-center justify-between">
          <h2 className="font-headline text-3xl font-bold">
            {locationFilter || typesFilter.length > 0 ? `Search Results (${displayProperties.length})` : 'Featured Properties'}
          </h2>
          {!locationFilter && typesFilter.length === 0 && (
            <Button variant="link" asChild>
              <Link href="/rent">View All Rentals</Link>
            </Button>
          )}
        </div>
        
        {displayProperties.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {displayProperties.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed py-24 text-center text-muted-foreground">
            <p className="text-xl font-semibold">No properties found in {locationFilter || 'this area'}.</p>
            <p>Try searching for nearby places like Rajamahendravaram, Kovvur, or Eluru.</p>
            <Button variant="outline" className="mt-4" asChild>
              <Link href="/">Clear Filters</Link>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
