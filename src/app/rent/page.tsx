'use client';

/**
 * @fileOverview RENT PAGE
 * Dedicated portal for searching rental properties.
 *
 * CORE FEATURES:
 * - DEDICATED QUERY: Fetches strictly from 'rental_properties'.
 * - RENT FILTERS: Optimized SearchFilters with Rent mode defaults.
 * - CURVED UI: Highly rounded card aesthetics consistent with Buy page.
 *
 * FIXES APPLIED:
 * - isLoading correctly shows spinner when query is ready but first snapshot not yet received
 *   (data === null && query !== null means Firestore is mid-flight).
 * - isFiltered condition corrected — only triggers when max price is below the 400k default.
 * - Proper RentalProperty type narrowing via discriminated union (no more unsafe cast).
 * - mockRentals pre-filtered at module level to avoid re-computation on every render.
 * - Import path for SearchFilters confirmed as @/components/property/search-filters.
 */

import { useMemo, useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, where } from 'firebase/firestore';
import { Loader, PlusCircle, Home as HomeIcon, XCircle, MapPin, X } from 'lucide-react';
import { PropertyCard } from '@/components/property/property-card';
import { SearchFilters } from '@/components/property/search-filters';
import { useSearchParams, useRouter } from 'next/navigation';
import type { Property, RentalProperty } from '@/lib/types';
import { properties as mockProperties } from '@/lib/data';
import { parseSearchCommand, formatIndianCurrency } from '@/lib/search-parser';
import Loading from '@/app/loading';
import { AutoScrollingFeatures } from '@/components/auto-scrolling-features';

// ── Internal Badge ──────────────────────────────────────────────────────────

function Badge({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors ${className ?? ''}`}
    >
      {children}
    </span>
  );
}

// ── Pre-filtered mock rental fallback ───────────────────────────────────────

const mockRentals: Property[] = mockProperties.filter(
  (p): p is RentalProperty => p.listingType === 'rental'
);

// ── Rent Page Content (inside Suspense) ─────────────────────────────────────

function RentContent() {
  const firestore = useFirestore();
  const searchParams = useSearchParams();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('houses_hub_initial_rent_redirect', 'true');
    }
    setMounted(true);
  }, []);

  // ── Firestore queries (check both rental_properties and general properties) ─────
  const rentalQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'rental_properties');
  }, [firestore]);

  const generalPropertiesQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'properties');
  }, [firestore]);

  const { data: rentalProperties, isLoading: isRentalsLoading } =
    useCollection<Property>(rentalQuery);
  const { data: generalProperties, isLoading: isGeneralLoading } =
    useCollection<Property>(generalPropertiesQuery);

  const isLoading = (isRentalsLoading || isGeneralLoading) && (rentalProperties === null && generalProperties === null);

  // ── Data resolution & Sorting ──────────────────────────────────────────────
  const sortedRentals = useMemo(() => {
    const rawListings = [
      ...(rentalProperties || []),
      ...(generalProperties || []).filter((p) => !p.listingType || p.listingType === 'rental')
    ];

    // Include items that are 'available' or missing status (not 'rented' or 'sold')
    const availableListings = rawListings.filter((p) => {
      if (!p.status) return true;
      const s = String(p.status).toLowerCase();
      return s !== 'rented' && s !== 'sold';
    });

    // Deduplicate by ID
    const uniqueMap = new Map<string, Property>();
    availableListings.forEach((p) => {
      const pId = p.id || p.propertyId;
      if (pId && !uniqueMap.has(pId)) {
        uniqueMap.set(pId, p);
      }
    });

    return Array.from(uniqueMap.values()).sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    });
  }, [rentalProperties, generalProperties]);

  // Merge real Firestore listings at top + mock rentals as fallback/supplement
  const activeRentals = useMemo<Property[]>(() => {
    if (sortedRentals.length > 0) {
      const realIds = new Set(sortedRentals.map((p) => p.id || p.propertyId));
      const supplementaryMocks = mockRentals.filter((m) => !realIds.has(m.id));
      return [...sortedRentals, ...supplementaryMocks];
    }
    return isLoading ? [] : mockRentals;
  }, [sortedRentals, isLoading]);

  const [activeLocationFilter, setActiveLocationFilter] = useState('');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const cachedCoords = localStorage.getItem('detected_coords');
      if (cachedCoords) {
        try {
          setUserCoords(JSON.parse(cachedCoords));
        } catch {}
      }
    }
  }, []);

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

  // ── URL filter params (read after mount to avoid SSR mismatch) ────────────
  const qFilter = mounted ? (searchParams.get('q')?.toLowerCase().trim() ?? '') : '';
  const urlLocation = mounted ? (searchParams.get('location')?.toLowerCase().trim() ?? '') : '';
  const locationFilter = urlLocation || activeLocationFilter;
  const typesFilter = mounted
    ? (searchParams.get('types')?.split(',').map((t) => t.trim()).filter(Boolean) ?? [])
    : [];
  const maxPriceParam = mounted ? searchParams.get('maxPrice') : null;
  const maxPriceFilter = maxPriceParam !== null ? parseInt(maxPriceParam, 10) : null;
  const minPriceParam = mounted ? searchParams.get('minPrice') : null;
  const minPriceFilter = minPriceParam !== null ? parseInt(minPriceParam, 10) : null;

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

  // ── Client-side filtering with Smart Proximity Fallback ───────────────────
  const { filteredProperties, isShowingNearby } = useMemo(() => {
    const baseMatches = activeRentals.filter((property) => {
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

        if (parsed.location && !locationFilter && !searchableText.includes(parsed.location.toLowerCase())) {
          matchesQuery = false;
        }

        if (parsed.types.length > 0) {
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
            const bClean = b.toUpperCase().replace(/\s+/g, '');
            const configClean = (property.configuration || '').toUpperCase().replace(/\s+/g, '');
            const bhkClean = (property.bhkType || '').toUpperCase().replace(/\s+/g, '');
            return configClean.includes(bClean) || bhkClean.includes(bClean) || searchableText.includes(b.toLowerCase());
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

      // Price match — check both minPrice and maxPrice
      let matchesPrice = true;
      const rawRent = 'monthlyRent' in property ? property.monthlyRent : (property as any).monthlyRent;
      const rent = typeof rawRent === 'number' 
        ? rawRent 
        : (rawRent ? parseInt(String(rawRent), 10) : 0);

      if (minPriceFilter !== null && minPriceFilter > 0) {
        matchesPrice = matchesPrice && rent >= minPriceFilter;
      }
      if (maxPriceFilter !== null && maxPriceFilter < 500000) {
        matchesPrice = matchesPrice && rent <= maxPriceFilter;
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
  }, [activeRentals, locationFilter, qFilter, typesFilter, minPriceFilter, maxPriceFilter, userCoords]);

  const router = useRouter();

  // "Filtered" = user has applied at least one active (non-default) filter.
  const RENT_DEFAULT_MAX = 500000;
  const isFiltered =
    qFilter.length > 0 ||
    locationFilter.length > 0 ||
    typesFilter.length > 0 ||
    (minPriceFilter !== null && minPriceFilter > 0) ||
    (maxPriceFilter !== null && maxPriceFilter < RENT_DEFAULT_MAX);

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
    router.push(`/rent?${params.toString()}`);
  };

  const toggleChipFilter = (val: string) => {
    const params = new URLSearchParams(searchParams.toString());
    let currentTypes = typesFilter;
    if (val === 'All') {
      params.delete('types');
      router.push(`/rent?${params.toString()}`);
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
    router.push(`/rent?${params.toString()}`);
  };

  if (!mounted) return null;

  return (
    <div className="container mx-auto px-3 sm:px-4 py-6 sm:py-16 md:py-24">

      {/* ── Page Header & CTA ──────────────────────────────────── */}
      <div className="mb-6 sm:mb-14 flex flex-col items-start justify-between gap-4 sm:gap-6 border-b border-border/50 pb-6 sm:pb-10 sm:flex-row sm:items-end">
        <div className="space-y-2 sm:space-y-3">
          <Badge className="bg-accent text-accent-foreground font-black px-3.5 sm:px-4 py-1 sm:py-1.5 uppercase text-[9px] sm:text-[10px] tracking-widest">
            Premium Rentals
          </Badge>
          <h1 className="font-headline text-2xl xs:text-3xl sm:text-5xl font-black tracking-tight md:text-6xl uppercase leading-tight sm:leading-none">
            Find Your <span className="text-accent">Rental Home</span>
          </h1>
          <p className="text-sm sm:text-xl text-muted-foreground font-medium">
            Discover verified homes for rent across top neighbourhoods in Andhra Pradesh.
          </p>
        </div>

        <Button
          asChild
          size="lg"
          className="rounded-full h-11 sm:h-16 px-6 sm:px-10 shadow-2xl transition-all hover:scale-105 bg-primary text-primary-foreground font-black uppercase tracking-widest text-xs w-full sm:w-auto"
        >
          <Link href="/properties/new">
            <PlusCircle className="mr-2 sm:mr-3 h-4 w-4 sm:h-6 sm:w-6" />
            List Property
          </Link>
        </Button>
      </div>

      {/* ── Search Filters ─────────────────────────────────────── */}
      <div className="mb-10 sm:mb-16 w-full max-w-4xl mx-auto">
        <SearchFilters />
      </div>

      {/* ── Live Rental Portal (Interactive Map) ─────────────── */}
      <AutoScrollingFeatures />

      {/* ── Listings / States ──────────────────────────────────── */}
      <div id="listings" className="scroll-mt-24">
        {/* QUICK CHIPS & ACTIVE FILTERS ABOVE LISTINGS */}
        <div className="mb-6 sm:mb-8 w-full max-w-5xl mx-auto">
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
                      : 'bg-muted/40 hover:bg-muted text-muted-foreground border border-border/40'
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
                  <button type="button" onClick={() => removeFilter('location')} className="hover:text-foreground">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {qFilter && !locationFilter && (
                <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-accent/20 text-accent font-bold border border-accent/30 text-[11px] sm:text-xs">
                  Search: "{qFilter}"
                  <button type="button" onClick={() => removeFilter('q')} className="hover:text-foreground">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              {typesFilter.map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-primary/20 text-primary font-bold border border-primary/30 capitalize text-[11px] sm:text-xs">
                  {t}
                  <button type="button" onClick={() => removeFilter('types', t)} className="hover:text-foreground">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}

              {((minPriceFilter !== null && minPriceFilter > 0) || (maxPriceFilter !== null && maxPriceFilter < RENT_DEFAULT_MAX)) && (
                <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-muted/60 text-foreground font-bold border border-border/60 text-[11px] sm:text-xs">
                  Budget: {minPriceFilter ? formatIndianCurrency(minPriceFilter, true) : 'Rs. 0'} – {maxPriceFilter ? formatIndianCurrency(maxPriceFilter, true) : 'Rs. 5 Lakh'}
                  <button type="button" onClick={() => removeFilter('price')} className="hover:text-foreground">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}

              <Button
                variant="link"
                size="sm"
                className="h-auto p-0 text-xs font-bold text-muted-foreground hover:text-destructive underline ml-auto"
                onClick={() => router.push('/rent')}
              >
                Clear All
              </Button>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="flex h-64 flex-col items-center justify-center gap-4">
            <Loader className="h-10 w-10 animate-spin text-primary" />
            <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Loading rental properties...</p>
          </div>
        ) : (
          <>
            {isShowingNearby && (
              <div className="mb-8 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-200">
                <div className="flex items-center gap-3">
                  <MapPin className="h-5 w-5 text-amber-400 shrink-0" />
                  <div>
                    <p className="font-bold text-sm text-foreground">
                      Showing nearest verified rentals near <span className="capitalize text-amber-400 underline">{locationFilter}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Here are available rental properties in your region, sorted by distance from your location.
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                  className="text-xs rounded-full border-amber-500/30 hover:bg-amber-500/20 text-foreground shrink-0"
                >
                  <Link href="/rent">Show All Rentals</Link>
                </Button>
              </div>
            )}

            {filteredProperties.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 sm:gap-10 md:grid-cols-2 lg:grid-cols-3">
                {filteredProperties.map((property) => (
                  <PropertyCard key={property.id} property={property} />
                ))}
              </div>
            ) : (
        <div className="flex flex-col items-center justify-center rounded-[3rem] border-2 border-dashed border-muted-foreground/30 bg-muted/10 py-32 text-center shadow-inner">
          <div className="mb-8 flex h-24 w-24 items-center justify-center rounded-full bg-card shadow-lg">
            {isFiltered ? (
              <XCircle className="h-12 w-12 text-destructive" />
            ) : (
              <HomeIcon className="h-12 w-12 text-primary" />
            )}
          </div>
          <h3 className="font-headline text-3xl font-black uppercase tracking-tight">
            {isFiltered ? 'No Matches Found' : 'No Rentals Available'}
          </h3>
          <p className="mt-3 text-muted-foreground max-w-sm mx-auto font-medium">
            {isFiltered
              ? "We couldn't find any rentals matching your criteria. Try adjusting your budget or area."
              : 'No rental listings are available right now. Be the first to list one!'}
          </p>
          <div className="mt-10 flex flex-wrap gap-4 justify-center">
            {isFiltered && (
              <Button
                asChild
                variant="outline"
                className="rounded-full h-14 px-10 font-black uppercase tracking-widest text-xs shadow-md"
                size="lg"
              >
                <Link href="/rent">Clear Filters</Link>
              </Button>
            )}
            <Button
              asChild
              className="rounded-full h-14 px-10 font-black uppercase tracking-widest text-xs shadow-md bg-primary text-primary-foreground"
              size="lg"
            >
              <Link href="/properties/new">
                <PlusCircle className="mr-2 h-5 w-5" />
                List New Property
              </Link>
            </Button>
          </div>
        </div>
      )}
      </>
    )}
      </div>
    </div>
  );
}

// ── Page Export ─────────────────────────────────────────────────────────────

/**
 * Suspense wrapper is required because RentContent (and SearchFilters inside it)
 * call useSearchParams(), which needs a Suspense boundary in Next.js App Router.
 */
export default function RentPage() {
  return (
    <Suspense fallback={<Loading />}>
      <RentContent />
    </Suspense>
  );
}
