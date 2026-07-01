'use client';

/**
 * @fileOverview HOME / BUY PAGE
 * This serves as the primary portal for BUYING properties.
 * 
 * FEATURES:
 * - HERO SECTION: "Find Your Next Home" branding with background video.
 * - SEARCH FILTERS: Integrates the premium SearchFilters with MapPin.
 * - SALE LISTINGS: Strictly displays properties from 'sale_properties'.
 * - CURVED DESIGN: All cards use the rounded-[2.5rem] aesthetic.
 */

import { useMemo, useRef, useEffect, useState, Suspense } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { PropertyCard } from '@/components/property/property-card';
import { SearchFilters } from '@/components/property/search-filters';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Loader, Volume2, VolumeX } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import type { Property } from '@/lib/types';
import Loading from './loading';

// Background assets
const HERO_VIDEO_URL = "https://assets.mixkit.co/videos/preview/mixkit-selecting-a-location-on-a-map-41724-large.mp4";

/**
 * Inner content component to handle search logic safely within a Suspense boundary.
 */
function HomeContent() {
  const searchParams = useSearchParams();
  const firestore = useFirestore();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [videoError, setVideoError] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Filter Extraction
  const locationFilter = mounted ? (searchParams.get('location')?.toLowerCase() || '') : '';
  const typesFilter = mounted ? (searchParams.get('types')?.split(',') || []) : [];
  const maxPriceFilter = mounted ? (searchParams.get('maxPrice') ? parseInt(searchParams.get('maxPrice')!) : null) : null;

  // DATABASE: Strictly SALE properties
  const saleQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'sale_properties'), orderBy('createdAt', 'desc'));
  }, [firestore]);

  const { data: sales, isLoading: isSalesLoading } = useCollection<Property>(saleQuery);

  const filteredProperties = useMemo(() => {
    if (!sales) return [];
    return sales.filter((property) => {
      const matchesLocation = !locationFilter || property.location.toLowerCase().includes(locationFilter);
      const matchesType = typesFilter.length === 0 || typesFilter.includes((property as any).propertyType);
      let matchesPrice = true;
      if (maxPriceFilter !== null) matchesPrice = (property as any).salePrice <= maxPriceFilter;
      return matchesLocation && matchesType && matchesPrice;
    });
  }, [sales, locationFilter, typesFilter, maxPriceFilter]);

  const isFiltered = locationFilter || typesFilter.length > 0 || (maxPriceFilter !== null && maxPriceFilter < 100000000);
  const displayProperties = isFiltered ? filteredProperties : filteredProperties.slice(0, 6);

  useEffect(() => {
    if (mounted && videoRef.current) {
      videoRef.current.muted = true;
      videoRef.current.play().catch(() => {});
    }
  }, [mounted]);

  const toggleMute = () => {
    if (videoRef.current) {
      const nextMutedState = !isMuted;
      videoRef.current.muted = nextMutedState;
      setIsMuted(nextMutedState);
    }
  };

  if (!mounted) return null;

  return (
    <div className="flex flex-col">
      {/* HERO SECTION */}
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
              onError={() => setVideoError(true)}
            >
              <source src={HERO_VIDEO_URL} type="video/mp4" />
            </video>
          ) : (
            <div className="h-full w-full bg-[url('https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&q=80&w=1920')] bg-cover bg-center" />
          )}
          <div className="absolute inset-0 bg-black/40" />
        </div>

        {!videoError && (
          <div className="absolute bottom-10 right-10 z-20">
            <Button
              variant="outline"
              size="icon"
              className="h-12 w-12 rounded-full border-white/20 bg-black/30 backdrop-blur-xl text-white hover:bg-black/50 transition-all"
              onClick={toggleMute}
            >
              {isMuted ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
            </Button>
          </div>
        )}
        
        <div className="relative z-10 flex h-full flex-col items-center justify-center space-y-8 text-center px-4">
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-8 duration-1000">
            <h1 className="font-headline text-4xl font-black md:text-5xl lg:text-6xl tracking-tight uppercase drop-shadow-xl leading-tight">
              Find Your <span className="text-accent drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]">Next Home</span>
            </h1>
            <p className="mx-auto max-w-2xl text-base md:text-lg text-gray-100 drop-shadow-md font-medium uppercase">
              PREMIUM PROPERTIES FOR SALE IN <span className="text-accent font-bold">ANDHRA PRADESH</span>
            </p>
          </div>

          <div className="w-full max-w-5xl mt-2 animate-in fade-in slide-in-from-bottom-12 duration-1000 delay-300">
            <SearchFilters />
          </div>
        </div>
      </section>

      {/* LISTINGS SECTION */}
      <section className="container mx-auto px-4 py-16 md:py-24">
        {isSalesLoading ? (
          <div className="flex h-64 items-center justify-center"><Loader className="h-8 w-8 animate-spin text-primary" /></div>
        ) : (
          <>
            <div className="mb-12 flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
              <div className="space-y-2">
                <h2 className="font-headline text-4xl font-bold">
                  {isFiltered ? `Search Results (${filteredProperties.length})` : 'Featured Properties for Sale'}
                </h2>
                <p className="text-muted-foreground">Handpicked verified listings for your peace of mind.</p>
              </div>
              {!isFiltered && (
                <Button variant="link" asChild className="text-lg">
                  <Link href="/rent">Looking to Rent instead?</Link>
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
              <div className="flex flex-col items-center justify-center rounded-[2.5rem] border-2 border-dashed py-32 text-center text-muted-foreground bg-muted/20">
                <p className="text-2xl font-semibold text-foreground">No properties match your criteria.</p>
                <p className="mt-2">Try adjusting your budget or search area.</p>
                <Button variant="outline" className="mt-8 px-8 h-12 text-lg rounded-full" asChild>
                  <Link href="/">Clear Filters</Link>
                </Button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

/**
 * Main Home Export with Suspense wrapper to handle useSearchParams() correctly.
 */
export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
      <HomeContent />
    </Suspense>
  );
}
