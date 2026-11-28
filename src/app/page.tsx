'use client';

import { useMemo, useRef, useEffect, useState, Suspense } from 'react';

import { PropertyCard } from '@/components/property/property-card';
import { SearchFilters } from '@/components/property/search-filters';
import { AutoScrollingFeatures } from '@/components/auto-scrolling-features';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Loader, X, MapPin } from 'lucide-react';
import { useSearchParams, useRouter } from 'next/navigation';
import type { Property } from '@/lib/types';
import { properties as mockProperties } from '@/lib/data';
import { parseSearchCommand, formatIndianCurrency } from '@/lib/search-parser';
import Loading from './loading';
import { AnimatedHeading } from '@/components/hero/animated-heading';
import { FadeIn } from '@/components/hero/fade-in';

const HERO_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260403_050628_c4e32401-fab4-4a27-b7a8-6e9291cd5959.mp4';

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mounted, setMounted] = useState(false);
  const [isRedirectingToRent, setIsRedirectingToRent] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hasInitialized = sessionStorage.getItem('houses_hub_initial_rent_redirect');
      if (!hasInitialized && !window.location.search) {
        sessionStorage.setItem('houses_hub_initial_rent_redirect', 'true');
        setIsRedirectingToRent(true);
        router.replace('/rent');
        return;
      }
      sessionStorage.setItem('houses_hub_initial_rent_redirect', 'true');
      const cachedCoords = localStorage.getItem('detected_coords');
      if (cachedCoords) {
        try {
          setUserCoords(JSON.parse(cachedCoords));
        } catch {}
      }
    }
    setMounted(true);
  }, [router]);

  const [activeLocationFilter, setActiveLocationFilter] = useState('');

  // Sync filters from URL safely after mount
  const qFilter = mounted ? searchParams.get('q')?.toLowerCase().trim() || '' : '';
  const urlLocation = mounted ? searchParams.get('location')?.toLowerCase().trim() || '' : '';
  const locationFilter = urlLocation || activeLocationFilter;

  useEffect(() => {
    const handleLocationDetected = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const area = detail?.area || detail?.name?.split(',')[0]?.trim();
      if (area) {
        setActiveLocationFilter(area.toLowerCase().trim());
      }
      if (detail?.coords) {
        setUserCoords(detail.coords);
      }
    };
    window.addEventListener('location_detected', handleLocationDetected);
    return () => window.removeEventListener('location_detected', handleLocationDetected);
  }, []);
  const typesFilter = mounted
    ? searchParams.get('types')?.split(',').map((t) => t.trim()).filter(Boolean) || []
    : [];
  const maxPriceFilter = mounted
    ? searchParams.get('maxPrice')
      ? parseInt(searchParams.get('maxPrice')!, 10)
      : null
    : null;
  const minPriceFilter = mounted
    ? searchParams.get('minPrice')
      ? parseInt(searchParams.get('minPrice')!, 10)
      : null
    : null;

  const [sales, setSales] = useState<Property[]>([]);
  const [isSalesLoading, setIsSalesLoading] = useState(true);

  useEffect(() => {
    async function fetchProperties() {
      try {
        const res = await fetch('/api/properties?type=sale');
        if (res.ok) {
          const data = await res.json();
          setSales(data.properties);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setIsSalesLoading(false);
      }
    }
    fetchProperties();
  }, []);

  const sortedSales = useMemo(() => {
    if (!sales) return [];
    return [...sales].sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    });
  }, [sales]);

  const activeSales = useMemo(() => {
    const mockSales = mockProperties.filter((p) => p.listingType === 'sale');
    if (sortedSales.length > 0) {
      const realIds = new Set(sortedSales.map((p) => p.id || p.propertyId));
      const supplementaryMocks = mockSales.filter((m) => !realIds.has(m.id));
      return [...sortedSales, ...supplementaryMocks];
    }
    return isSalesLoading ? [] : mockSales;
  }, [sortedSales, isSalesLoading]);

  // Haversine distance helper (km)
  const getDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
  };

  // Filter the result set based on user criteria, with smart nearby fallback
  const { filteredProperties, isShowingNearby } = useMemo(() => {
    const baseMatches = activeSales.filter((property) => {
      const searchableText = [
        property.title,
        property.description,
        property.addressString,
        typeof property.location === 'string' ? property.location : '',
        property.configuration,
        property.bhkType,
        property.propertyType,
        property.registrationType,
        ...(property.amenities || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      // Search query matching
      let matchesQuery = true;
      if (qFilter && qFilter !== locationFilter) {
        const parsed = parseSearchCommand(qFilter);

        if (parsed.location && !locationFilter) {
          matchesQuery = searchableText.includes(parsed.location.toLowerCase());
        }

        if (parsed.types.length > 0 && typesFilter.length === 0) {
          const typeMatch = parsed.types.some((t) => {
            const tLow = t.toLowerCase();
            return (
              searchableText.includes(tLow) ||
              property.propertyType?.toLowerCase() === tLow ||
              property.registrationType?.toLowerCase() === tLow ||
              property.configuration?.toLowerCase() === tLow ||
              property.bhkType?.toLowerCase() === tLow
            );
          });
          if (!typeMatch) matchesQuery = false;
        }

        if (!parsed.location && parsed.types.length === 0) {
          const stopWords = new Set(['in', 'at', 'near', 'around', 'by', 'for', 'sale', 'rent', 'under', 'below', 'above', 'over', 'the', 'a', 'an', 'and', 'with', 'to']);
          const words = qFilter
            .toLowerCase()
            .split(/[\s,]+/)
            .filter((w) => w.length > 1 && !stopWords.has(w) && !/^\d+$/.test(w));
          if (words.length > 0) {
            const allWordsMatch = words.every((word) => searchableText.includes(word));
            if (!allWordsMatch) matchesQuery = false;
          }
        }
      }

      // Type / BHK filters matching
      let matchesType = true;
      if (typesFilter.length > 0) {
        const bhkFilters = typesFilter.filter((t) => /\d\s*bhk/i.test(t));
        const propTypeFilters = typesFilter.filter((t) => !/\d\s*bhk/i.test(t));

        let bhkMatch = true;
        if (bhkFilters.length > 0) {
          bhkMatch = bhkFilters.some((b) => {
            const bNum = b.replace(/\D/g, '');
            const configClean = (property.configuration || '').toUpperCase();
            const bhkClean = (property.bhkType || '').toUpperCase();
            const textHasBhk = searchableText.includes(`${bNum}bhk`) || searchableText.includes(`${bNum} bk`);
            return configClean.includes(`${bNum}BHK`) || bhkClean.includes(`${bNum}BHK`) || textHasBhk;
          });
        }

        let propMatch = true;
        if (propTypeFilters.length > 0) {
          propMatch = propTypeFilters.some((t) => {
            const tLow = t.toLowerCase();
            return (
              (property.propertyType && property.propertyType.toLowerCase() === tLow) ||
              (property.registrationType && property.registrationType.toLowerCase() === tLow) ||
              searchableText.includes(tLow)
            );
          });
        }

        matchesType = bhkMatch && propMatch;
      }

      // Price matching
      let matchesPrice = true;
      const price = ('salePrice' in property ? property.salePrice : (property as any).salePrice || (property as any).price) || 0;
      if (minPriceFilter !== null && minPriceFilter > 0) {
        matchesPrice = matchesPrice && price >= minPriceFilter;
      }
      if (maxPriceFilter !== null && maxPriceFilter < 100000000) {
        matchesPrice = matchesPrice && price <= maxPriceFilter;
      }

      return matchesQuery && matchesType && matchesPrice;
    });

    const getPoint = (p: Property) => {
      const loc: any = p.location;
      if (loc && typeof loc === 'object') {
        const lat = loc.latitude ?? loc._lat ?? loc.lat;
        const lng = loc.longitude ?? loc._long ?? loc.lng;
        if (typeof lat === 'number' && typeof lng === 'number' && lat !== 0) return { lat, lng };
      }
      const geo: any = p.geoPoint;
      if (geo && typeof geo === 'object') {
        const lat = geo.latitude ?? geo._lat ?? geo.lat;
        const lng = geo.longitude ?? geo._long ?? geo.lng;
        if (typeof lat === 'number' && typeof lng === 'number' && lat !== 0) return { lat, lng };
      }
      const anyP = p as any;
      if (typeof anyP.latitude === 'number' && typeof anyP.longitude === 'number' && anyP.latitude !== 0) {
        return { lat: anyP.latitude, lng: anyP.longitude };
      }
      return null;
    };

    if (!locationFilter) {
      return { filteredProperties: baseMatches, isShowingNearby: false };
    }

    const cleanLoc = locationFilter.toLowerCase().trim();
    const tokens = cleanLoc
      .split(/[,–-]+/)
      .map((t) => t.trim())
      .filter((t) => t.length > 1);

    const directMatches = baseMatches.filter((property) => {
      const searchableText = [
        property.title,
        property.description,
        property.addressString,
        typeof property.location === 'string' ? property.location : '',
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (tokens.length > 0) {
        return tokens.some((token) => searchableText.includes(token));
      }
      return searchableText.includes(cleanLoc);
    });

    if (directMatches.length > 0) {
      if (userCoords && userCoords.lat && userCoords.lng) {
        const sortedDirect = [...directMatches].sort((a, b) => {
          const ptA = getPoint(a);
          const ptB = getPoint(b);
          if (!ptA) return 1;
          if (!ptB) return -1;
          const distA = getDistanceKm(userCoords.lat, userCoords.lng, ptA.lat, ptA.lng);
          const distB = getDistanceKm(userCoords.lat, userCoords.lng, ptB.lat, ptB.lng);
          return distA - distB;
        });
        return { filteredProperties: sortedDirect, isShowingNearby: false };
      }
      return { filteredProperties: directMatches, isShowingNearby: false };
    }

    // Smart Proximity Fallback: Sort by distance from user coordinates
    if (userCoords && userCoords.lat && userCoords.lng) {
      const sortedByDistance = [...baseMatches].sort((a, b) => {
        const ptA = getPoint(a);
        const ptB = getPoint(b);
        if (!ptA) return 1;
        if (!ptB) return -1;
        const distA = getDistanceKm(userCoords.lat, userCoords.lng, ptA.lat, ptA.lng);
        const distB = getDistanceKm(userCoords.lat, userCoords.lng, ptB.lat, ptB.lng);
        return distA - distB;
      });
      return { filteredProperties: sortedByDistance, isShowingNearby: true };
    }

    return { filteredProperties: baseMatches, isShowingNearby: true };
  }, [activeSales, locationFilter, qFilter, typesFilter, minPriceFilter, maxPriceFilter, userCoords]);

  const removeFilter = (key: 'location' | 'types' | 'price' | 'q', typeVal?: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (key === 'location') {
      params.delete('location');
      setActiveLocationFilter('');
    }
    if (key === 'q') params.delete('q');
    if (key === 'price') {
      params.delete('minPrice');
      params.delete('maxPrice');
    }
    if (key === 'types' && typeVal) {
      const remaining = typesFilter.filter((t) => t.toLowerCase() !== typeVal.toLowerCase());
      if (remaining.length > 0) {
        params.set('types', remaining.join(','));
      } else {
        params.delete('types');
      }
    }
    router.push(`/?${params.toString()}`);
  };

  const toggleChipFilter = (val: string) => {
    const params = new URLSearchParams(searchParams.toString());
    let currentTypes = typesFilter;
    if (val === 'All') {
      params.delete('types');
      router.push(`/?${params.toString()}`);
      return;
    }

    if (currentTypes.some((t) => t.toLowerCase() === val.toLowerCase())) {
      currentTypes = currentTypes.filter((t) => t.toLowerCase() !== val.toLowerCase());
    } else {
      currentTypes = [...currentTypes, val];
    }

    if (currentTypes.length > 0) {
      params.set('types', currentTypes.join(','));
    } else {
      params.delete('types');
    }
    router.push(`/?${params.toString()}`);
  };

  const isFiltered =
    qFilter.length > 0 ||
    locationFilter.length > 0 ||
    typesFilter.length > 0 ||
    (minPriceFilter !== null && minPriceFilter > 0) ||
    (maxPriceFilter !== null && maxPriceFilter < 100000000);

  const displayProperties = isFiltered
    ? filteredProperties
    : filteredProperties.slice(0, 9);

  if (!mounted || isRedirectingToRent) return null;

  return (
    <div className="flex flex-col min-h-screen bg-black text-white font-sans">
      {/* VEX HERO SECTION */}
      <section className="relative min-h-[85svh] sm:min-h-screen w-full overflow-hidden text-white flex flex-col justify-between">
        {/* Background video - CROPPED TO SHOW ONLY CLOUDS */}
        <div className="absolute inset-0 z-0 overflow-hidden">
          <video
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            className="h-[180%] w-full object-cover object-top scale-125 origin-top pointer-events-none -translate-y-[5%]"
          >
            <source src={HERO_VIDEO_URL} type="video/mp4" />
          </video>
        </div>

        {/* Hero Content (Bottom of viewport) */}
        <div className="relative z-10 px-3 sm:px-6 md:px-12 lg:px-16 pb-6 sm:pb-12 lg:pb-16 flex-1 flex flex-col justify-end items-center text-center">
          {/* Main Branding */}
          <FadeIn delay={200} duration={1000} className="w-full max-w-4xl mb-4 sm:mb-8">
            <div className="space-y-2 sm:space-y-4">
              <h1 className="font-headline text-2xl xs:text-3xl sm:text-5xl font-black md:text-7xl lg:text-8xl tracking-tight uppercase drop-shadow-2xl leading-tight sm:leading-none text-white">
                Find Your <span className="text-accent italic drop-shadow-[0_4px_4px_rgba(0,0,0,0.8)]">Next Home</span>
              </h1>
              <p className="mx-auto max-w-3xl text-[10px] xs:text-xs sm:text-sm md:text-base text-gray-200 drop-shadow-lg font-black uppercase tracking-[0.18em] sm:tracking-[0.3em] opacity-90">
                EXPLORE EXCLUSIVE PROPERTIES FOR SALE IN <span className="text-accent">ANDHRA PRADESH</span>
              </p>
            </div>
          </FadeIn>

          {/* Search Filters Portal */}
          <FadeIn delay={600} duration={1000} className="w-full max-w-5xl">
            <SearchFilters />
          </FadeIn>
        </div>
      </section>

      {/* INTERACTIVE FEATURE CONTAINER */}
      <AutoScrollingFeatures />

      {/* LISTINGS SECTION */}
      <section id="listings" className="container mx-auto px-3 sm:px-4 py-8 sm:py-20 md:py-28 scroll-mt-20">
        {/* QUICK CHIPS & ACTIVE FILTERS ABOVE LISTINGS */}
        <div className="mb-8 sm:mb-10 w-full max-w-5xl mx-auto">
          {/* QUICK CHIPS ROW (Horizontally scrollable with smooth touch on mobile) */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-1 max-w-full">
            {['All', '1BHK', '2BHK', '3BHK', '4BHK+', 'flat', 'villa', 'house', 'penthouse'].map((chip) => {
              const isSelected = chip === 'All' 
                ? typesFilter.length === 0
                : typesFilter.some((t) => t.toLowerCase() === chip.toLowerCase());
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => toggleChipFilter(chip)}
                  className={`px-3 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-bold uppercase transition-all whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-primary text-primary-foreground shadow-md scale-105'
                      : 'bg-muted/40 hover:bg-muted text-gray-300 border border-border/40'
                  }`}
                >
                  {chip}
                </button>
              );
            })}
          </div>

          {/* ACTIVE FILTER BADGES ROW */}
          {isFiltered && (
            <div className="mt-3 sm:mt-4 p-2.5 sm:p-3 rounded-xl bg-card/60 border border-border/40 flex flex-wrap gap-1.5 sm:gap-2 items-center text-xs">
              <span className="font-black text-muted-foreground uppercase text-[10px] tracking-wider mr-1">Active:</span>
              
              {locationFilter && (
                <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-accent/20 text-accent font-bold border border-accent/30 text-[11px] sm:text-xs">
                  Location: {locationFilter}
                  <button type="button" onClick={() => removeFilter('location')} className="hover:text-white">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {qFilter && !locationFilter && (
                <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-accent/20 text-accent font-bold border border-accent/30 text-[11px] sm:text-xs">
                  Search: "{qFilter}"
                  <button type="button" onClick={() => removeFilter('q')} className="hover:text-white">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {typesFilter.map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-primary/20 text-primary font-bold border border-primary/30 capitalize text-[11px] sm:text-xs">
                  {t}
                  <button type="button" onClick={() => removeFilter('types', t)} className="hover:text-white">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}

              {((minPriceFilter !== null && minPriceFilter > 0) || (maxPriceFilter !== null && maxPriceFilter < 100000000)) && (
                <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-muted/60 text-white font-bold border border-border/60 text-[11px] sm:text-xs">
                  Budget: {minPriceFilter ? formatIndianCurrency(minPriceFilter, true) : 'Rs. 0'} – {maxPriceFilter ? formatIndianCurrency(maxPriceFilter, true) : 'Rs. 10 Cr'}
                  <button type="button" onClick={() => removeFilter('price')} className="hover:text-white">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs font-bold text-muted-foreground hover:text-destructive underline ml-auto"
                onClick={() => router.push('/')}
              >
                Clear All
              </Button>
            </div>
          )}
        </div>

        {isSalesLoading ? (
          <div className="flex h-64 items-center justify-center">
            <Loader className="h-10 w-10 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <div className="mb-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-end border-b border-border/50 pb-6">
              <div className="space-y-1">
                <h2 className="font-headline text-3xl md:text-4xl font-black uppercase tracking-tight text-white">
                  {isFiltered
                    ? `Found (${filteredProperties.length}) Properties`
                    : 'Featured Listings'}
                </h2>
                <p className="text-muted-foreground text-sm md:text-base font-medium">
                  {isFiltered
                    ? 'Listings matching your selected search criteria.'
                    : 'Browse our curated selection of verified homes for sale.'}
                </p>
              </div>
              {!isFiltered && (
                <Button variant="link" asChild className="text-sm md:text-base font-bold group text-white">
                  <Link href="/rent">
                    Looking to Rent?{' '}
                    <span className="ml-2 group-hover:translate-x-1 transition-transform">
                      →
                    </span>
                  </Link>
                </Button>
              )}
            </div>

            {isShowingNearby && (
              <div className="mb-8 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-200">
                <div className="flex items-center gap-3">
                  <MapPin className="h-5 w-5 text-amber-400 shrink-0" />
                  <div>
                    <p className="font-bold text-sm text-foreground">
                      Showing nearest verified homes near <span className="capitalize text-amber-400 underline">{locationFilter}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Here are available properties in your region, sorted by distance from your location.
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => removeFilter('location')}
                  className="text-xs rounded-full border-amber-500/30 hover:bg-amber-500/20 text-foreground shrink-0"
                >
                  Show All Listings
                </Button>
              </div>
            )}

            {displayProperties.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 sm:gap-10 md:grid-cols-2 lg:grid-cols-3">
                {displayProperties.map((property) => (
                  <PropertyCard key={property.id} property={property} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-[3rem] border-2 border-dashed border-muted-foreground/30 py-32 text-center bg-muted/10">
                <p className="text-3xl font-black text-foreground uppercase tracking-tight">
                  No results found.
                </p>
                <p className="mt-2 text-muted-foreground max-w-xs mx-auto">
                  Try broadening your search or resetting your budget filters.
                </p>
                <Button
                  variant="outline"
                  className="mt-10 px-10 h-14 text-sm font-black uppercase rounded-full shadow-lg"
                  asChild
                >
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

export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
      <HomeContent />
    </Suspense>
  );
}
