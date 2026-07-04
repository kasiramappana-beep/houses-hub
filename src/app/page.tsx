'use client';

/**
 * @fileOverview HOME / BUY PAGE
 * This is the primary portal for BUYING properties in Andhra Pradesh.
 * 
 * CORE FEATURES:
 * - HERO SECTION: "Find Your Next Home" branding.
 * - EXCLUSIVE QUERY: Only shows properties from 'sale_properties' collection.
 * - SEARCH INTEGRATION: Optimized SearchFilters with budget and location tracking.
 * - INTERACTIVE FEATURES: Dynamic map container below search (Step 1 Architecture).
 * - CURVED UI: All cards and containers use the rounded-[2.5rem] aesthetic.
 */

import { useMemo, useRef, useEffect, useState, Suspense } from 'react';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, where } from 'firebase/firestore';
import { PropertyCard } from '@/components/property/property-card';
import { SearchFilters } from '@/components/property/search-filters';
import { AutoScrollingFeatures } from '@/components/auto-scrolling-features';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Loader, Volume2, VolumeX } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import type { Property } from '@/lib/types';
import Loading from './loading';

// High-quality background assets for the Hero
const HERO_VIDEO_URL = "https://assets.mixkit.co/videos/preview/mixkit-selecting-a-location-on-a-map-41724-large.mp4";

/**
 * Inner component wrapped in Suspense to handle search param hydration.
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

  // Sync filters from URL safely after mount
  const locationFilter = mounted ? (searchParams.get('location')?.toLowerCase() || '') : '';
  const typesFilter = mounted ? (searchParams.get('types')?.split(',') || []) : [];
  const maxPriceFilter = mounted ? (searchParams.get('maxPrice') ? parseInt(searchParams.get('maxPrice')!) : null) : null;

  // DATABASE: Strictly query SALE properties ordered by recency
  const saleQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'sale_properties'), where('status', '==', 'available'), orderBy('createdAt', 'desc'));
  }, [firestore]);

  const { data: sales, isLoading: isSalesLoading } = useCollection<Property>(saleQuery);

  // Filter the result set based on user criteria (Step 2 Schema)
  const filteredProperties = useMemo(() => {
    if (!sales) return [];
    return sales.filter((property) => {
      const matchesLocation = !locationFilter || (property.addressString || '').toLowerCase().includes(locationFilter);
      const matchesType = typesFilter.length === 0 || typesFilter.includes(property.registrationType);
      let matchesPrice = true;
      if (maxPriceFilter !== null && (property as any).salePrice) {
          matchesPrice = (property as any).salePrice <= maxPriceFilter;
      }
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
      {/* HERO SECTION: FIND YOUR NEXT HOME */}
      <section className="relative h-[85vh] w-full overflow-hidden text-white">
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
          <div className="absolute inset-0 bg-black/50" />
        </div>

        {/* Video Controls */}
        {!videoError && (
          <div className="absolute bottom-10 right-10 z-20">
            <Button
              variant="outline"
              size="icon"
              className="h-12 w-12 rounded-full border-white/20 bg-black/40 backdrop-blur-xl text-white hover:bg-black/60 transition-all shadow-xl"
              onClick={toggleMute}
            >
              {isMuted ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
            </Button>
          </div>
        )}
        
        {/* Branding & Search Portal */}
        <div className="relative z-10 flex h-full flex-col items-center justify-center space-y-10 text-center px-4">
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-8 duration-1000">
            <h1 className="font-headline text-5xl font-black md:text-7xl lg:text-8xl tracking-tighter uppercase drop-shadow-2xl leading-none">
              Find Your <span className="text-accent italic drop-shadow-[0_4px_4px_rgba(0,0,0,0.8)]">Next Home</span>
            </h1>
            <p className="mx-auto max-w-3xl text-sm md:text-base text-gray-200 drop-shadow-lg font-black uppercase tracking-[0.3em] opacity-90">
              EXPLORE EXCLUSIVE PROPERTIES FOR SALE IN <span className="text-accent">ANDHRA PRADESH</span>
            </p>
          </div>

          <div className="w-full max-w-5xl mt-4 animate-in fade-in slide-in-from-bottom-12 duration-1000 delay-300">
            <SearchFilters />
          </div>
        </div>
      </section>

      {/* INTERACTIVE FEATURE CONTAINER (Step 1 Architecture) */}
      <AutoScrollingFeatures />

      {/* LISTINGS SECTION: CURVED CARDS */}
      <section className="container mx-auto px-4 py-20 md:py-28">
        {isSalesLoading ? (
          <div className="flex h-64 items-center justify-center"><Loader className="h-10 w-10 animate-spin text-primary" /></div>
        ) : (
          <>
            <div className="mb-14 flex flex-col items-start justify-between gap-6 md:flex-row md:items-end border-b border-border/50 pb-8">
              <div className="space-y-2">
                <h2 className="font-headline text-4xl font-black uppercase tracking-tight">
                  {isFiltered ? `Found (${filteredProperties.length}) Properties` : 'Featured Listings'}
                </h2>
                <p className="text-muted-foreground text-lg font-medium">Browse our curated selection of verified homes for sale.</p>
              </div>
              {!isFiltered && (
                <Button variant="link" asChild className="text-lg font-bold group">
                  <Link href="/rent">
                    Looking to Rent? <span className="ml-2 group-hover:translate-x-1 transition-transform">→</span>
                  </Link>
                </Button>
              )}
            </div>
            
            {displayProperties.length > 0 ? (
              <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-3">
                {displayProperties.map((property) => (
                  <PropertyCard key={property.id} property={property} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-[3rem] border-2 border-dashed border-muted-foreground/30 py-32 text-center bg-muted/10">
                <p className="text-3xl font-black text-foreground uppercase tracking-tight">No results found.</p>
                <p className="mt-2 text-muted-foreground max-w-xs mx-auto">Try broadening your search or resetting your budget filters.</p>
                <Button variant="outline" className="mt-10 px-10 h-14 text-sm font-black uppercase rounded-full shadow-lg" asChild>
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

/**
 * Main Buy Page Export
 */
export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
      <HomeContent />
    </Suspense>
  );
}
