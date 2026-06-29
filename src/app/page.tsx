'use client';

import { useMemo, useRef, useEffect, useState } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { PropertyCard } from '@/components/property-card';
import { SearchFilters } from '@/components/search-filters';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Loader, Volume2, VolumeX } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import type { Property } from '@/lib/types';

export default function Home() {
  const searchParams = useSearchParams();
  const firestore = useFirestore();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isMuted, setIsMuted] = useState(true);

  const locationFilter = searchParams.get('location')?.toLowerCase() || '';
  const typesFilter = searchParams.get('types')?.split(',') || [];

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

  // Attempt to autoplay with audio, fallback to muted if blocked
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.play().catch(() => {
        // Autoplay with sound is usually blocked by browsers
        setIsMuted(true);
      });
    }
  }, []);

  const toggleMute = () => {
    if (videoRef.current) {
      const nextMutedState = !isMuted;
      videoRef.current.muted = nextMutedState;
      setIsMuted(nextMutedState);
      // Ensure it's playing if we unmute
      if (!nextMutedState) {
        videoRef.current.play().catch(() => {});
      }
    }
  };

  if (isRentalsLoading || isSalesLoading) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {/* Hero Section with Video Background and Audio */}
      <section className="relative h-[70vh] w-full overflow-hidden text-white">
        <div className="absolute inset-0 z-0">
          <video
            ref={videoRef}
            src="https://assets.mixkit.co/videos/preview/mixkit-selecting-a-location-on-a-map-41724-large.mp4"
            muted={isMuted}
            loop
            playsInline
            autoPlay
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-black/50" />
        </div>

        {/* Audio Toggle Button */}
        <div className="absolute bottom-6 right-6 z-20">
          <Button
            variant="outline"
            size="icon"
            className="h-12 w-12 rounded-full border-white/20 bg-black/30 backdrop-blur-sm text-white hover:bg-black/50 hover:border-white/40 transition-all"
            onClick={toggleMute}
            title={isMuted ? "Unmute Video" : "Mute Video"}
          >
            {isMuted ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
          </Button>
        </div>
        
        <div className="relative z-10 flex h-full flex-col items-center justify-center space-y-6 text-center">
          <h1 className="font-headline text-5xl font-bold md:text-7xl drop-shadow-lg animate-in fade-in slide-in-from-bottom-4 duration-1000">
            Find Your Next Home
          </h1>
          <p className="max-w-2xl text-lg md:text-2xl text-gray-100 drop-shadow-md animate-in fade-in slide-in-from-bottom-6 duration-1000 delay-200">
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
