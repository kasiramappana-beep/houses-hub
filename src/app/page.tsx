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
  const [videoError, setVideoError] = useState(false);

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

  // Force autoplay logic
  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.muted = true; // Always start muted for autoplay success
      const playPromise = video.play();
      
      if (playPromise !== undefined) {
        playPromise.catch((error) => {
          console.error("Video Autoplay failed:", error);
          // If it fails even while muted, it might be a source issue
          setVideoError(true);
        });
      }
    }
  }, []);

  const toggleMute = () => {
    if (videoRef.current) {
      const nextMutedState = !isMuted;
      videoRef.current.muted = nextMutedState;
      setIsMuted(nextMutedState);
      
      // Some browsers require explicit play call after unmuting if they paused it
      if (!nextMutedState) {
        videoRef.current.play().catch(() => {
          console.warn("Could not resume play with audio. User interaction required.");
        });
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
      <section className="relative h-[75vh] w-full overflow-hidden text-white">
        <div className="absolute inset-0 z-0">
          {!videoError ? (
            <video
              ref={videoRef}
              src="https://assets.mixkit.co/videos/preview/mixkit-modern-apartment-complex-exterior-4432-large.mp4"
              muted={true}
              loop
              playsInline
              autoPlay
              className="h-full w-full object-cover transition-opacity duration-1000"
              onWaiting={() => console.log("Video buffering...")}
              onError={() => setVideoError(true)}
            />
          ) : (
            <div className="h-full w-full bg-[url('https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&q=80')] bg-cover bg-center" />
          )}
          <div className="absolute inset-0 bg-black/40" />
        </div>

        {/* Audio Toggle Button */}
        {!videoError && (
          <div className="absolute bottom-10 right-10 z-20">
            <Button
              variant="outline"
              size="icon"
              className="h-14 w-14 rounded-full border-white/30 bg-black/40 backdrop-blur-md text-white hover:bg-black/60 hover:border-white/50 transition-all hover:scale-110"
              onClick={toggleMute}
              title={isMuted ? "Unmute Sound" : "Mute Sound"}
            >
              {isMuted ? <VolumeX className="h-7 w-7" /> : <Volume2 className="h-7 w-7" />}
            </Button>
          </div>
        )}
        
        <div className="relative z-10 flex h-full flex-col items-center justify-center space-y-8 text-center px-4">
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-8 duration-1000">
            <h1 className="font-headline text-5xl font-bold md:text-8xl drop-shadow-2xl">
              Find Your Next Home
            </h1>
            <p className="mx-auto max-w-3xl text-xl md:text-3xl text-gray-200 drop-shadow-xl font-light">
              Premium properties and rentals across Andhra Pradesh.
            </p>
          </div>
          <div className="w-full max-w-5xl mt-4 animate-in fade-in slide-in-from-bottom-12 duration-1000 delay-300">
            <SearchFilters />
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-16 md:py-24">
        <div className="mb-12 flex items-end justify-between">
          <div className="space-y-2">
            <h2 className="font-headline text-4xl font-bold">
              {locationFilter || typesFilter.length > 0 ? `Search Results (${displayProperties.length})` : 'Featured Properties'}
            </h2>
            <p className="text-muted-foreground">Handpicked properties for you in Andhra Pradesh.</p>
          </div>
          {!locationFilter && typesFilter.length === 0 && (
            <Button variant="link" asChild className="text-lg">
              <Link href="/rent">View All Rentals</Link>
            </Button>
          )}
        </div>
        
        {displayProperties.length > 0 ? (
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {displayProperties.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed py-32 text-center text-muted-foreground bg-muted/20">
            <p className="text-2xl font-semibold text-foreground">No properties match your criteria.</p>
            <p className="mt-2">Try widening your search area or removing filters.</p>
            <Button variant="outline" className="mt-8 px-8 h-12 text-lg rounded-full" asChild>
              <Link href="/">Clear All Filters</Link>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
