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
  const [mounted, setMount] = useState(false);

  // Sync mount to avoid hydration mismatch
  useEffect(() => {
    setMount(true);
  }, []);

  const locationFilter = mounted ? (searchParams.get('location')?.toLowerCase() || '') : '';
  const typesFilter = mounted ? (searchParams.get('types')?.split(',') || []) : [];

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
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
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

  const displayProperties = (locationFilter || typesFilter.length > 0)
    ? filteredProperties 
    : filteredProperties.slice(0, 6);

  useEffect(() => {
    if (mounted && videoRef.current) {
      videoRef.current.muted = true;
      videoRef.current.play().catch((error) => {
        console.warn("Video Autoplay failed:", error);
        // We don't immediately set error here, only if the source actually fails
      });
    }
  }, [mounted]);

  const toggleMute = () => {
    if (videoRef.current) {
      const nextMutedState = !isMuted;
      videoRef.current.muted = nextMutedState;
      setIsMuted(nextMutedState);
      if (!nextMutedState) {
        videoRef.current.play().catch(() => {});
      }
    }
  };

  if (!mounted) return null;

  return (
    <div className="flex flex-col">
      {/* Hero Section with Video Background */}
      <section className="relative h-[80vh] w-full overflow-hidden text-white">
        <div className="absolute inset-0 z-0 bg-black">
          {!videoError ? (
            <video
              ref={videoRef}
              muted={true}
              loop
              playsInline
              autoPlay
              className="h-full w-full object-cover transition-opacity duration-1000"
              onCanPlayThrough={() => console.log("Video source loaded")}
              onError={(e) => {
                console.error("Video loading error:", e);
                setVideoError(true);
              }}
            >
              <source 
                src="https://assets.mixkit.co/videos/preview/mixkit-modern-apartment-complex-exterior-4432-large.mp4" 
                type="video/mp4" 
              />
              {/* Fallback source in case first one fails */}
              <source 
                src="https://joy1.videvo.net/videvo_files/video/free/2021-04/large_watermarked/210329_06B_Residential_Area_4k_012_preview.mp4" 
                type="video/mp4" 
              />
            </video>
          ) : (
            <div 
              className="h-full w-full bg-[url('https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&q=80&w=1920')] bg-cover bg-center" 
              role="img" 
              aria-label="Modern luxury home"
            />
          )}
          <div className="absolute inset-0 bg-black/40" />
        </div>

        {/* Audio Toggle */}
        {!videoError && (
          <div className="absolute bottom-10 right-10 z-20">
            <Button
              variant="outline"
              size="icon"
              className="h-12 w-12 rounded-full border-white/20 bg-black/30 backdrop-blur-xl text-white hover:bg-black/50 hover:border-white/40 transition-all"
              onClick={toggleMute}
            >
              {isMuted ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
            </Button>
          </div>
        )}
        
        <div className="relative z-10 flex h-full flex-col items-center justify-center space-y-10 text-center px-4">
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-8 duration-1000">
            <h1 className="font-headline text-6xl font-black md:text-8xl lg:text-9xl tracking-tighter uppercase drop-shadow-2xl leading-none">
              Find Your <span className="text-accent drop-shadow-[0_4px_4px_rgba(0,0,0,0.5)]">Next Home</span>
            </h1>
            <p className="mx-auto max-w-3xl text-lg md:text-2xl text-gray-100 drop-shadow-lg font-medium tracking-wide">
              DISCOVER PREMIUM PROPERTIES ACROSS ANDHRA PRADESH
            </p>
          </div>
          <div className="w-full max-w-5xl mt-4 animate-in fade-in slide-in-from-bottom-12 duration-1000 delay-300">
            <SearchFilters />
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-16 md:py-24">
        {(isRentalsLoading || isSalesLoading) ? (
          <div className="flex h-64 items-center justify-center"><Loader className="h-8 w-8 animate-spin text-primary" /></div>
        ) : (
          <>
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
          </>
        )}
      </section>
    </div>
  );
}
