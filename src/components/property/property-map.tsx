'use client';

/**
 * @fileOverview PROPERTY MAP COMPONENT
 * Step 3-5 Implementation: Native Leaflet Map with Dynamic Theme Switching.
 * Real-time data streaming segregated for Buy ("sale") vs Rent ("rental").
 * 
 * FEATURES:
 * - Strict Separation: Buy page shows Sale properties; Rent page shows Rental properties.
 * - Marker Navigation: Clicking any marker (e.g. 4BHK+, Villa) or its popup navigates
 *   directly to that property's card with smooth scrolling and radiant glow highlight.
 * - Full Property Coverage: Real Firestore properties + mock properties with fallback coordinates.
 * - BHK-labeled map markers with house-type icons.
 * - Quick BHK filter chips at map bottom.
 */

import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';
import type { Property } from '@/lib/types';
import { properties as mockProperties } from '@/lib/data';
import { Navigation, Eye, Moon, Sun, Globe, Check, Layers, X, LocateFixed, Loader } from 'lucide-react';
import { renderToString } from 'react-dom/server';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { PropertyCard } from '@/components/property/property-card';
import Link from 'next/link';
import { useSearchParams, usePathname, useRouter } from 'next/navigation';
import { parseSearchCommand, formatIndianCurrency } from '@/lib/search-parser';
import { useToast } from '@/hooks/use-toast';

// Fix default asset paths for Leaflet markers in Next.js SSR environment
if (typeof window !== 'undefined') {
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  });
}

// User location matched from Google Maps (Agiripalle / Eluru, Andhra Pradesh)
const GOOGLE_MAPS_CENTER: [number, number] = [16.6690816, 80.7305216];

type MapTheme = 'dark' | 'light' | 'satellite';

const THEMES: Record<MapTheme, { url: string; label: string; icon: React.ReactNode }> = {
  dark: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    label: 'Dark Mode',
    icon: <Moon size={16} />,
  },
  light: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    label: 'Light Mode',
    icon: <Sun size={16} />,
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    label: 'Satellite',
    icon: <Globe size={16} />,
  },
};

// ── BHK Shortcut Filter Chips ───────────────────────────────────────────────
type BHKFilter = '1BHK' | '2BHK' | '3BHK' | '4BHK+' | 'Villa' | 'All';

const BHK_CHIPS: { label: BHKFilter; color: string }[] = [
  { label: 'All',   color: '#94a3b8' },
  { label: '1BHK',  color: '#8b5cf6' },
  { label: '2BHK',  color: '#2179ff' },
  { label: '3BHK',  color: '#10b981' },
  { label: '4BHK+', color: '#f59e0b' },
  { label: 'Villa',  color: '#ef4444' },
];

const createUserIcon = () => {
  return L.divIcon({
    className: 'user-location-marker',
    html: `
      <div style="position: relative; display: flex; align-items: center; justify-content: center;">
        <div style="position: absolute; width: 32px; height: 32px; background: rgba(33, 121, 255, 0.4); border-radius: 50%; animation: pulse-blue 2s infinite;"></div>
        <div style="width: 18px; height: 18px; background: #2179ff; border: 3px solid white; border-radius: 50%; box-shadow: 0 0 15px rgba(0,0,0,0.5);"></div>
      </div>
      <style>
        @keyframes pulse-blue {
          0% { transform: scale(0.6); opacity: 0.8; }
          70% { transform: scale(1.8); opacity: 0; }
          100% { transform: scale(0.6); opacity: 0; }
        }
      </style>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
};

// ── Security Helpers: HTML & String Sanitization ───────────────────────────
function escapeHtml(str: unknown): string {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeJsString(str: unknown): string {
  if (typeof str !== 'string') return '';
  return encodeURIComponent(str);
}

function isFiniteCoordinate(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    !isNaN(lat) &&
    !isNaN(lng) &&
    isFinite(lat) &&
    isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Creates a BHK-labeled map marker icon.
 * Shows the BHK type (e.g., "4BHK+", "Villa") directly on the marker.
 * Fully interactive with pointer-events enabled and XSS-sanitized HTML.
 */
const createBHKIcon = (bhkLabel: string, color: string, isLive: boolean, propId: string) => {
  const liveRingHtml = isLive
    ? `<div style="position: absolute; top: -6px; left: -6px; width: 56px; height: 50px; border-radius: 16px; border: 2px solid #10b981; animation: pulse-live 2s infinite; pointer-events: none;"></div>`
    : '';

  const liveDotHtml = isLive
    ? `<div style="position: absolute; top: -4px; right: -4px; width: 12px; height: 12px; background: #10b981; border: 2px solid white; border-radius: 50%; z-index: 10; box-shadow: 0 0 6px rgba(16,185,129,0.6); pointer-events: none;"></div>`
    : '';

  const safePropId = escapeJsString(propId);
  const safeBhkLabel = escapeHtml(bhkLabel);
  const safeColor = escapeHtml(color);

  return L.divIcon({
    className: 'custom-map-marker',
    html: `
      <div
        class="bhk-marker-wrapper"
        data-property-id="${safePropId}"
        onclick="window.__openPropertyCard && window.__openPropertyCard(decodeURIComponent('${safePropId}'), event)"
        onpointerup="window.__openPropertyCard && window.__openPropertyCard(decodeURIComponent('${safePropId}'), event)"
        style="position: relative; cursor: pointer; pointer-events: auto !important; display: inline-block; user-select: none;"
        title="Click to preview property card"
      >
        ${liveRingHtml}
        ${liveDotHtml}
        <div class="bhk-marker-pill" style="background-color: ${safeColor}; min-width: 46px; height: 38px; border-radius: 12px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 14px rgba(0,0,0,0.45); border: 2px solid white; padding: 0 8px; cursor: pointer; pointer-events: auto;">
          <span style="color: white; font-size: 11px; font-weight: 900; letter-spacing: 0.5px; text-transform: uppercase; white-space: nowrap; pointer-events: auto;">${safeBhkLabel}</span>
        </div>
      </div>
    `,
    iconSize: [52, 40],
    iconAnchor: [26, 40],
    popupAnchor: [0, -42],
  });
};

/**
 * Resolves BHK label and color for a given property.
 */
function resolveBHKInfo(prop: Property): { label: string; color: string } {
  const config = (prop.configuration || '').toUpperCase().trim();
  const bhk = (prop.bhkType || '').toUpperCase().trim();
  const regType = (prop.registrationType || '').toLowerCase().trim();
  const propType = (prop.propertyType || '').toLowerCase().trim();

  // 1. Prioritize specific BHK configuration so 4BHK shows "4BHK+"
  if (config.includes('4BHK') || bhk.includes('4BHK') || config.includes('4 BHK') || bhk.includes('4 BHK') || config.includes('4+') || bhk.includes('4+')) {
    return { label: '4BHK+', color: '#f59e0b' };
  }
  if (config.includes('3BHK') || bhk.includes('3BHK') || config.includes('3 BHK') || bhk.includes('3 BHK')) {
    return { label: '3BHK', color: '#10b981' };
  }
  if (config.includes('2BHK') || bhk.includes('2BHK') || config.includes('2 BHK') || bhk.includes('2 BHK')) {
    return { label: '2BHK', color: '#2179ff' };
  }
  if (config.includes('1BHK') || bhk.includes('1BHK') || config.includes('1 BHK') || bhk.includes('1 BHK')) {
    return { label: '1BHK', color: '#8b5cf6' };
  }

  // 2. Fallbacks for unconfigured property types
  if (regType === 'villa' || propType === 'villa') return { label: 'Villa', color: '#ef4444' };
  if (regType === 'penthouse' || propType === 'penthouse') return { label: 'PH', color: '#f59e0b' };
  if (regType === 'flat' || propType === 'flat') return { label: 'Flat', color: '#2179ff' };
  if (regType === 'house' || propType === 'house') return { label: 'House', color: '#6366f1' };

  return { label: 'Home', color: '#94a3b8' };
}

/**
 * Checks if a property matches a given BHK filter chip.
 */
function matchesBHKChip(prop: Property, chip: BHKFilter): boolean {
  if (chip === 'All') return true;
  const { label } = resolveBHKInfo(prop);
  if (chip === 'Villa') return label === 'Villa' || prop.propertyType === 'villa' || prop.registrationType === 'villa';
  if (chip === '4BHK+') return label === '4BHK+';
  if (chip === '1BHK') return label === '1BHK';
  if (chip === '2BHK') return label === '2BHK';
  if (chip === '3BHK') return label === '3BHK';
  return false;
}

/**
 * Validates if coordinates are plausibly within the Andhra Pradesh / regional South India bounds.
 * (Roughly 13.0°N to 20.0°N, 76.5°E to 85.5°E)
 */
function isValidAPCoords(lat?: number, lng?: number): boolean {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!isFiniteCoordinate(lat, lng)) return false;
  return lat >= 13.0 && lat <= 20.5 && lng >= 76.5 && lng <= 85.5;
}

/**
 * Robust coordinate extractor that handles GeoPoint, plain object, lat/lng, and AP town fallbacks.
 * Discards any coordinates outside the Andhra Pradesh region and falls back to verified town centroids.
 */
function extractPropertyCoords(prop: Property): { lat: number; lng: number } {
  let cand: { lat: number; lng: number } | null = null;

  // 1. Check prop.location
  const loc: any = prop.location;
  if (loc && typeof loc === 'object') {
    const lat = loc.latitude ?? loc._lat ?? loc.lat;
    const lng = loc.longitude ?? loc._long ?? loc.lng;
    if (isFiniteCoordinate(lat, lng)) {
      cand = { lat, lng };
    }
  }

  // 2. Check prop.geoPoint
  if (!cand) {
    const geo: any = prop.geoPoint;
    if (geo && typeof geo === 'object') {
      const lat = geo.latitude ?? geo._lat ?? geo.lat;
      const lng = geo.longitude ?? geo._long ?? geo.lng;
      if (isFiniteCoordinate(lat, lng)) {
        cand = { lat, lng };
      }
    }
  }

  // 3. Check direct latitude/longitude keys
  if (!cand) {
    const lat = (prop as any).latitude;
    const lng = (prop as any).longitude;
    if (isFiniteCoordinate(lat, lng)) {
      cand = { lat, lng };
    }
  }

  // If candidate is a valid regional coordinate inside Andhra Pradesh, use it!
  if (cand && isValidAPCoords(cand.lat, cand.lng)) {
    return cand;
  }

  // 4. Fallback based on recognized Andhra Pradesh locations in text
  const text = `${prop.addressString || ''} ${typeof prop.location === 'string' ? prop.location : ''} ${prop.title || ''}`.toLowerCase();
  if (text.includes('undi')) return { lat: 16.5866, lng: 81.4608 };
  if (text.includes('bhimavaram')) return { lat: 16.5449, lng: 81.5212 };
  if (text.includes('gopalapuram')) return { lat: 17.1084, lng: 81.5422 };
  if (text.includes('kakinada')) return { lat: 16.9891, lng: 82.2475 };
  if (text.includes('rajahmundry') || text.includes('rajamahendravaram')) return { lat: 17.0005, lng: 81.8040 };
  if (text.includes('peddapuram')) return { lat: 17.0767, lng: 82.1390 };
  if (text.includes('samalkot')) return { lat: 17.0531, lng: 82.1695 };
  if (text.includes('vijayawada')) return { lat: 16.5062, lng: 80.6480 };
  if (text.includes('visakhapatnam') || text.includes('vizag')) return { lat: 17.6868, lng: 83.2185 };
  if (text.includes('eluru')) return { lat: 16.7107, lng: 81.0952 };
  if (text.includes('agiripalle')) return { lat: 16.6691, lng: 80.7305 };
  if (text.includes('tanuku')) return { lat: 16.7565, lng: 81.6811 };
  if (text.includes('palakollu')) return { lat: 16.5273, lng: 81.7335 };
  if (text.includes('tadepalligudem')) return { lat: 16.8145, lng: 81.5266 };
  if (text.includes('nuzvid')) return { lat: 16.7906, lng: 80.8524 };
  if (text.includes('narasapuram') || text.includes('narsapur')) return { lat: 16.4385, lng: 81.6965 };
  if (text.includes('guntur')) return { lat: 16.3067, lng: 80.4365 };
  if (text.includes('tirupati')) return { lat: 13.6288, lng: 79.4192 };
  if (text.includes('hyderabad')) return { lat: 17.3850, lng: 78.4867 };

  // Default coordinate center (Agiripalle / Eluru, Andhra Pradesh)
  return { lat: 16.6690816, lng: 80.7305216 };
}

export interface PropertyMapProps {
  mode?: 'sale' | 'rental';
}

export function PropertyMap({ mode }: PropertyMapProps) {
  // Track whether we've done the initial fitBounds so it doesn't re-jump on every filter change
  const initialFitDoneRef = useRef(false);
  const firestore = useFirestore();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  
  const [currentTheme, setCurrentTheme] = useState<MapTheme>('dark');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocatingUser, setIsLocatingUser] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeBHKChip, setActiveBHKChip] = useState<BHKFilter>('All');
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const { toast } = useToast();
  const allPropertiesRef = useRef<Property[]>([]);

  // Determine effective mode: props -> pathname -> searchParams -> default sale
  const effectiveMode: 'sale' | 'rental' = useMemo(() => {
    if (mode === 'rental' || mode === 'sale') return mode;
    if (pathname === '/rent') return 'rental';
    const paramMode = searchParams.get('mode');
    if (paramMode === 'rental') return 'rental';
    return 'sale';
  }, [mode, pathname, searchParams]);

  // Sync filters from URL
  const qFilter = searchParams.get('q')?.toLowerCase() || '';
  const locationFilter = searchParams.get('location')?.toLowerCase() || '';
  const typesFilter = searchParams.get('types')?.split(',').filter(Boolean) || [];
  const maxPriceFilter = searchParams.get('maxPrice') ? parseInt(searchParams.get('maxPrice')!, 10) : null;
  const minPriceFilter = searchParams.get('minPrice') ? parseInt(searchParams.get('minPrice')!, 10) : null;

  // Synchronize activeBHKChip from URL typesFilter (Search bar and quick chips)
  useEffect(() => {
    const bhk = typesFilter.find((t) => /\d\s*bhk/i.test(t));
    if (bhk) {
      const clean = bhk.toUpperCase().replace(/\s+/g, '');
      if (clean.includes('1BHK')) setActiveBHKChip('1BHK');
      else if (clean.includes('2BHK')) setActiveBHKChip('2BHK');
      else if (clean.includes('3BHK')) setActiveBHKChip('3BHK');
      else if (clean.includes('4BHK')) setActiveBHKChip('4BHK+');
    } else if (typesFilter.some((t) => t.toLowerCase() === 'villa')) {
      setActiveBHKChip('Villa');
    } else {
      setActiveBHKChip('All');
    }
  }, [searchParams]);

  // Click handler to update map chip and URL query params simultaneously
  const handleBHKChipClick = (label: BHKFilter) => {
    setActiveBHKChip(label);
    const params = new URLSearchParams(searchParams.toString());
    const currentTypes = params.get('types')?.split(',').filter(Boolean) || [];
    const retainedTypes = currentTypes.filter(
      (t) => !/\d\s*bhk/i.test(t) && t.toLowerCase() !== 'villa' && t !== 'All'
    );
    if (label !== 'All') {
      retainedTypes.push(label);
    }
    if (retainedTypes.length > 0) {
      params.set('types', retainedTypes.join(','));
    } else {
      params.delete('types');
    }
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  // Firestore queries segregated by mode
  const saleQuery = useMemoFirebase(() => {
    if (!firestore || effectiveMode !== 'sale') return null;
    return collection(firestore, 'sale_properties');
  }, [firestore, effectiveMode]);

  const rentalQuery = useMemoFirebase(() => {
    if (!firestore || effectiveMode !== 'rental') return null;
    return collection(firestore, 'rental_properties');
  }, [firestore, effectiveMode]);

  const generalQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'properties');
  }, [firestore]);

  const { data: sales } = useCollection<Property>(saleQuery);
  const { data: rentals } = useCollection<Property>(rentalQuery);
  const { data: generalProps } = useCollection<Property>(generalQuery);

  // Combine real properties from Firestore and mock properties for the active mode
  const allProperties = useMemo(() => {
    const isRental = effectiveMode === 'rental';
    const targetListingType = isRental ? 'rental' : 'sale';

    // 1. Gather Firestore properties matching the mode
    const firestoreList: Property[] = [];
    if (isRental && rentals) {
      firestoreList.push(...rentals);
    } else if (!isRental && sales) {
      firestoreList.push(...sales);
    }

    if (generalProps) {
      const matchingGeneral = generalProps.filter((p) => {
        if (!p.listingType) return !isRental; // default to sale if omitted
        return p.listingType === targetListingType;
      });
      firestoreList.push(...matchingGeneral);
    }

    // Filter available statuses
    const availableFirestore = firestoreList.filter((p) => {
      if (!p.status) return true;
      const s = String(p.status).toLowerCase();
      return s !== 'rented' && s !== 'sold';
    });

    // 2. Gather mock properties for this mode
    const relevantMocks = mockProperties.filter((p) => p.listingType === targetListingType);

    // 3. Deduplicate
    const uniqueMap = new Map<string, Property>();
    availableFirestore.forEach((p) => {
      const pId = p.id || p.propertyId;
      if (pId) uniqueMap.set(pId, p);
    });

    relevantMocks.forEach((m) => {
      const mId = m.id || m.propertyId;
      if (mId && !uniqueMap.has(mId)) {
        uniqueMap.set(mId, m);
      }
    });

    return Array.from(uniqueMap.values());
  }, [effectiveMode, sales, rentals, generalProps]);

  allPropertiesRef.current = allProperties;

  // Reactive filtering logic for markers
  const filteredProperties = useMemo(() => {
    return allProperties.filter((prop) => {
      // 1. BHK chip filter
      if (!matchesBHKChip(prop, activeBHKChip)) return false;

      // 2. Full searchable text for the property
      const searchableText = [
        prop.title,
        prop.description,
        prop.addressString,
        typeof prop.location === 'string' ? prop.location : '',
        prop.configuration,
        prop.bhkType,
        prop.propertyType,
        prop.registrationType,
        ...(prop.amenities || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      // Location matching
      if (locationFilter) {
        if (!searchableText.includes(locationFilter.toLowerCase())) return false;
      }

      // Search query matching
      if (qFilter) {
        const parsed = parseSearchCommand(qFilter);

        if (parsed.location && !searchableText.includes(parsed.location.toLowerCase())) {
          return false;
        }

        if (parsed.types.length > 0) {
          const typeMatch = parsed.types.some((t) => {
            const tLow = t.toLowerCase();
            return (
              searchableText.includes(tLow) ||
              prop.propertyType?.toLowerCase() === tLow ||
              prop.registrationType?.toLowerCase() === tLow ||
              prop.configuration?.toLowerCase() === tLow ||
              prop.bhkType?.toLowerCase() === tLow
            );
          });
          if (!typeMatch) return false;
        }

        if (!parsed.location && parsed.types.length === 0) {
          const stopWords = new Set(['in', 'at', 'near', 'around', 'by', 'for', 'sale', 'rent', 'under', 'below', 'above', 'over', 'the', 'a', 'an', 'and', 'with', 'to']);
          const words = qFilter
            .toLowerCase()
            .split(/[\s,]+/)
            .filter((w) => w.length > 1 && !stopWords.has(w) && !/^\d+$/.test(w));
          if (words.length > 0) {
            const allWordsMatch = words.every((word) => searchableText.includes(word));
            if (!allWordsMatch) return false;
          }
        }
      }

      // 3. Type / BHK check (URL params)
      if (typesFilter.length > 0) {
        const bhkFilters = typesFilter.filter((t) => /\d\s*bhk/i.test(t));
        const propTypeFilters = typesFilter.filter((t) => !/\d\s*bhk/i.test(t));

        let bhkMatch = true;
        if (bhkFilters.length > 0) {
          bhkMatch = bhkFilters.some((b) => {
            const bClean = b.toUpperCase().replace(/\s+/g, '');
            const configClean = (prop.configuration || '').toUpperCase().replace(/\s+/g, '');
            const bhkClean = (prop.bhkType || '').toUpperCase().replace(/\s+/g, '');
            return configClean.includes(bClean) || bhkClean.includes(bClean) || searchableText.includes(b.toLowerCase());
          });
        }

        let propMatch = true;
        if (propTypeFilters.length > 0) {
          propMatch = propTypeFilters.some((t) => {
            const tLow = t.toLowerCase();
            return (
              (prop.propertyType && prop.propertyType.toLowerCase() === tLow) ||
              (prop.registrationType && prop.registrationType.toLowerCase() === tLow) ||
              searchableText.includes(tLow)
            );
          });
        }

        if (!bhkMatch || !propMatch) return false;
      }

      // 4. Price check
      const rawPrice = prop.listingType === 'sale' ? prop.salePrice : (prop as any).monthlyRent;
      const price = typeof rawPrice === 'number' ? rawPrice : Number(rawPrice || 0);
      if (minPriceFilter !== null && minPriceFilter > 0) {
        if (price < minPriceFilter) return false;
      }
      if (maxPriceFilter !== null) {
        if (price > maxPriceFilter) return false;
      }

      return true;
    });
  }, [allProperties, locationFilter, qFilter, typesFilter, minPriceFilter, maxPriceFilter, activeBHKChip]);

  /**
   * Action to navigate to the property card and illuminate it.
   * Scrolls to listings section first, then retries finding the card element.
   */
  const navigateToPropertyCard = useCallback((propertyId: string, listingType?: string) => {
    const rawId = typeof propertyId === 'string' ? propertyId : '';
    const cleanId = decodeURIComponent(rawId).trim().slice(0, 200);
    if (!cleanId) return;

    const elementId = `property-${cleanId}`;

    const tryScrollToCard = (attempts = 0) => {
      const cardEl = document.getElementById(elementId);
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        window.dispatchEvent(new CustomEvent('highlight_property_card', { detail: { id: cleanId } }));
        return;
      }
      if (attempts < 8) {
        setTimeout(() => tryScrollToCard(attempts + 1), 200);
      }
    };

    const targetPath = listingType === 'rental' ? '/rent' : '/';
    if (window.location.pathname !== targetPath) {
      // Cross-page: navigate with hash, card will highlight on load
      window.location.href = `${targetPath}#${elementId}`;
      return;
    }

    // Scroll to listings section first to force cards into DOM
    const listingsEl = document.getElementById('listings');
    if (listingsEl) {
      listingsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    // Then retry finding the specific card
    setTimeout(() => tryScrollToCard(), 400);
  }, []);

  /**
   * Center map on user's current GPS location, or fallback to server IP location.
   */
  const handleCenterOnMe = useCallback(async () => {
    setIsLocatingUser(true);

    const onCoordsResolved = (lat: number, lng: number, locName?: string) => {
      setUserCoords({ lat, lng });
      if (mapInstanceRef.current) {
        mapInstanceRef.current.flyTo([lat, lng], 14, { duration: 0.75, easeLinearity: 0.25 });
      }
      setIsLocatingUser(false);
      toast({
        title: 'Location Centered',
        description: locName ? `Centered on ${locName.split(',')[0]}` : `Map centered at ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      });
    };

    const fallbackIP = async () => {
      try {
        const res = await fetch('/api/ip-location');
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.coords) {
            onCoordsResolved(data.coords.lat, data.coords.lng, data.name);
            window.dispatchEvent(new CustomEvent('location_detected', { detail: data }));
            return;
          }
        }
      } catch (e) {
        console.warn(e);
      }
      // Regional default fallback: Bhimavaram
      onCoordsResolved(16.5449, 81.5212, 'Bhimavaram, West Godavari');
    };

    if (typeof window !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          try {
            const res = await fetch(`/api/reverse-geocode?lat=${lat}&lng=${lng}`);
            if (res.ok) {
              const data = await res.json();
              if (data.success) {
                onCoordsResolved(lat, lng, data.name);
                window.dispatchEvent(new CustomEvent('location_detected', { detail: data }));
                return;
              }
            }
          } catch (e) {
            console.warn(e);
          }
          onCoordsResolved(lat, lng);
        },
        async () => {
          await fallbackIP();
        },
        { enableHighAccuracy: true, timeout: 3500, maximumAge: 60000 }
      );
    } else {
      await fallbackIP();
    }
  }, [toast]);

  // Expose navigation and modal opening functions to window for HTML popup and direct marker click triggers
  useEffect(() => {
    let lastWindowTriggerTime = 0;
    const handleOpenProperty = (id: string, e?: any) => {
      if (e) {
        if (typeof e.stopPropagation === 'function') e.stopPropagation();
        if (e.originalEvent && typeof e.originalEvent.stopPropagation === 'function') {
          e.originalEvent.stopPropagation();
        }
      }

      const now = Date.now();
      if (now - lastWindowTriggerTime < 250) return;
      lastWindowTriggerTime = now;

      const rawId = typeof id === 'string' ? id : '';
      const cleanId = decodeURIComponent(rawId).trim().slice(0, 200);
      if (!cleanId) return;

      const found = allPropertiesRef.current.find(p => 
        String(p.propertyId || p.id).trim() === cleanId ||
        String(p.id).trim() === cleanId ||
        String(p.propertyId || '').trim() === cleanId
      ) || mockProperties.find(p =>
        String(p.propertyId || p.id).trim() === cleanId ||
        String(p.id).trim() === cleanId ||
        String((p as any).propertyId || '').trim() === cleanId
      );

      if (found) {
        setSelectedProperty(found);
      }
    };

    (window as any).__openPropertyCard = handleOpenProperty;
    (window as any).openPropertyCardModal = handleOpenProperty;
    (window as any).navigateToPropertyCard = (id: string, listingType?: string) => {
      navigateToPropertyCard(id, listingType);
    };

    return () => {
      delete (window as any).__openPropertyCard;
      delete (window as any).openPropertyCardModal;
      delete (window as any).navigateToPropertyCard;
    };
  }, [navigateToPropertyCard]);

  // Listen for focus_map_property event (e.g. when location is clicked on a property card)
  useEffect(() => {
    const handleFocusProperty = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail) return;
      const { id, coords } = detail;
      if (coords && typeof coords.lat === 'number' && typeof coords.lng === 'number' && mapInstanceRef.current) {
        mapInstanceRef.current.flyTo([coords.lat, coords.lng], 15, { duration: 0.75, easeLinearity: 0.25 });
      }
      if (id) {
        const found = allPropertiesRef.current.find(p => String(p.propertyId || p.id) === String(id));
        if (found) {
          setSelectedProperty(found);
        }
      }
    };

    window.addEventListener('focus_map_property', handleFocusProperty);
    return () => {
      window.removeEventListener('focus_map_property', handleFocusProperty);
    };
  }, []);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    let initialCenter: [number, number] = GOOGLE_MAPS_CENTER;
    const cached = localStorage.getItem('detected_coords');
    if (cached) {
      try { 
        const coords = JSON.parse(cached);
        if (typeof coords.lat === 'number' && typeof coords.lng === 'number') {
          initialCenter = [coords.lat, coords.lng];
          setUserCoords(coords);
        }
      } catch (e) {
        console.error("Error loading cached location:", e);
      }
    }

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 13,
      scrollWheelZoom: false,
      zoomControl: false,
      tap: false, // Disables Leaflet's tap emulation which drops click events on touch/hybrid Windows devices
      touchZoom: true,
      bounceAtZoomLimits: false,
    } as any);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const tileLayer = L.tileLayer(THEMES[currentTheme].url, {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
      crossOrigin: true,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    tileLayerRef.current = tileLayer;
    markersLayerRef.current = markersLayer;

    const resizeTimer = setTimeout(() => {
      if (mapInstanceRef.current) {
        try {
          map.invalidateSize();
        } catch (_) {}
      }
    }, 300);

    return () => {
      clearTimeout(resizeTimer);
      if (mapInstanceRef.current) {
        try {
          if (markersLayerRef.current) {
            markersLayerRef.current.clearLayers();
          }
          mapInstanceRef.current.off();
          mapInstanceRef.current.remove();
        } catch (_) {}
        mapInstanceRef.current = null;
        tileLayerRef.current = null;
        markersLayerRef.current = null;
      }
    };
  }, []);

  // Listen for GPS location detection events
  useEffect(() => {
    const handleLocationDetected = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      const coords = detail?.coords;
      if (coords && typeof coords.lat === 'number' && typeof coords.lng === 'number') {
        setUserCoords(coords);
        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([coords.lat, coords.lng], 14, { duration: 0.75, easeLinearity: 0.25 });
        }
      }
    };

    window.addEventListener('location_detected', handleLocationDetected);
    return () => {
      window.removeEventListener('location_detected', handleLocationDetected);
    };
  }, []);

  // Sync Map Theme
  useEffect(() => {
    if (tileLayerRef.current) {
      tileLayerRef.current.setUrl(THEMES[currentTheme].url);
    }
  }, [currentTheme]);

  // Render Markers
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();

    // 1. User location marker
    if (userCoords) {
      L.marker([userCoords.lat, userCoords.lng], {
        icon: createUserIcon(),
        zIndexOffset: 1000
      })
      .bindPopup(`
        <div class="p-3 text-center">
          <p class="font-black text-[10px] uppercase tracking-widest text-primary m-0">You Are Here</p>
          <p class="text-[9px] text-muted-foreground mt-0.5">Andhra Pradesh Portal</p>
        </div>
      `, { className: 'custom-popup' })
      .addTo(markersLayerRef.current!);
    }

    // 2. Property markers
    filteredProperties.forEach((prop) => {
      const propId = prop.propertyId || prop.id;
      if (!propId) return;

      const coords = extractPropertyCoords(prop);
      const lat = coords.lat;
      const lng = coords.lng;

      const { label: bhkLabel, color: bhkColor } = resolveBHKInfo(prop);
      const isLive = !!(prop as any).liveView;



      const rawPrice = prop.listingType === 'rental' ? (prop as any).monthlyRent : prop.salePrice;
      const priceDisplay = formatIndianCurrency(Number(rawPrice || 0), prop.listingType === 'sale');
      const liveTagHtml = isLive
        ? `<span style="background: #10b981; color: white; font-size: 8px; font-weight: 900; padding: 2px 6px; border-radius: 9999px; text-transform: uppercase; margin-left: 6px; letter-spacing: 0.5px;">Live</span>`
        : '';

      const safeTitle = escapeHtml(prop.title);
      const safeConfig = escapeHtml(prop.configuration || prop.bhkType || 'Verified');
      const safeType = escapeHtml(prop.registrationType || prop.listingType || 'Residential');
      const safePrice = escapeHtml(priceDisplay);
      const safePropId = escapeJsString(propId);
      const safeListingType = escapeJsString(prop.listingType || '');

      const popupHtml = `
        <div style="padding: 14px; min-width: 230px; font-family: inherit;">
          <div style="margin-bottom: 8px;">
            <h4 style="font-weight: 900; font-size: 13px; text-transform: uppercase; margin: 0 0 4px 0; color: #0f172a; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
              ${safeTitle}
              ${liveTagHtml}
            </h4>
            <div style="display: inline-flex; align-items: center; gap: 4px; font-size: 10px; font-weight: 900; color: #2563eb; background: #eff6ff; padding: 2px 8px; border-radius: 9999px; text-transform: uppercase;">
              ${safeConfig} • ${safeType}
            </div>
          </div>
          <div style="font-size: 17px; font-weight: 900; color: #0f172a; margin-bottom: 10px;">
            ${safePrice} ${prop.listingType === 'rental' ? '<span style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase;">/ month</span>' : ''}
          </div>
          <div style="display: flex; flex-direction: column; gap: 6px;">
            <button
              type="button"
              onclick="window.navigateToPropertyCard && window.navigateToPropertyCard(decodeURIComponent('${safePropId}'), decodeURIComponent('${safeListingType}'))"
              style="width: 100%; background: #2563eb; color: white; border: none; font-size: 10px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; padding: 8px 12px; border-radius: 10px; cursor: pointer; box-shadow: 0 2px 8px rgba(37,99,235,0.3); transition: all 0.2s;"
            >
              Scroll to Card &darr;
            </button>
            <button
              type="button"
              onclick="window.openPropertyCardModal && window.openPropertyCardModal(decodeURIComponent('${safePropId}'))"
              style="width: 100%; background: #f1f5f9; color: #0f172a; border: 1px solid #e2e8f0; font-size: 9px; font-weight: 800; text-transform: uppercase; padding: 7px 8px; border-radius: 8px; cursor: pointer;"
            >
              Quick Preview
            </button>
          </div>
        </div>
      `;

      const marker = L.marker([lat, lng], {
        icon: createBHKIcon(bhkLabel, bhkColor, isLive, propId),
        title: `${prop.title} - Click to preview property`,
        riseOnHover: true,
        interactive: true,
      });

      let lastClickTimestamp = 0;
      const openCardPreview = (e?: any) => {
        if (e) {
          if (typeof e.stopPropagation === 'function') e.stopPropagation();
          if (e.originalEvent && typeof e.originalEvent.stopPropagation === 'function') {
            e.originalEvent.stopPropagation();
          }
        }

        // 250ms debounce guard to prevent double-firing between Leaflet marker and DOM element
        const now = Date.now();
        if (now - lastClickTimestamp < 250) return;
        lastClickTimestamp = now;

        // Open quick-preview modal cleanly without moving the map or pulsing
        setSelectedProperty(prop);
      };

      // 1. Direct Leaflet marker click & tap handlers
      marker.on('click', openCardPreview);
      marker.on('tap', openCardPreview);

      marker.addTo(markersLayerRef.current!);

      // 2. DOM-level click, touch, and pointerup event listeners on the marker element
      // This guarantees 100% reliable clicks on touch devices, tablets, and Windows touchscreens
      // without relying on Leaflet's tap emulation which suppresses click events
      const markerEl = marker.getElement();
      if (markerEl) {
        markerEl.addEventListener('click', openCardPreview);
        markerEl.addEventListener('touchend', openCardPreview);
        markerEl.addEventListener('pointerup', openCardPreview);
      }
    });

    // Auto-fit bounds only on the FIRST load so the map doesn't jump on every filter change
    if (!initialFitDoneRef.current && filteredProperties.length > 0 && mapInstanceRef.current) {
      initialFitDoneRef.current = true;
      const coordsList = filteredProperties.map((p) => {
        const c = extractPropertyCoords(p);
        return [c.lat, c.lng] as [number, number];
      });
      if (coordsList.length === 1) {
        mapInstanceRef.current.setView(coordsList[0], 11, { animate: true });
      } else if (coordsList.length > 1) {
        const bounds = L.latLngBounds(coordsList);
        mapInstanceRef.current.fitBounds(bounds.pad(0.25), { maxZoom: 12, animate: true });
      }
    }
  }, [filteredProperties, userCoords, activeBHKChip]);

  return (
    <>
    <div className={cn("h-full w-full relative group/map isolate", currentTheme === 'dark' && "theme-dark-map")}>
      {/* Map Controls (Top Right: Theme Switcher & Locate Me) */}
      <div className="absolute top-3 right-3 sm:top-6 sm:right-6 z-[1000] flex flex-col items-end gap-2 sm:gap-3">
        {/* Re-center on My Location Button */}
        <Button
          variant="secondary"
          size="icon"
          onClick={handleCenterOnMe}
          disabled={isLocatingUser}
          title="Center on My Location"
          className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl sm:rounded-2xl bg-black/60 backdrop-blur-xl border border-white/10 text-white shadow-2xl transition-all hover:bg-black/80 hover:scale-105 disabled:opacity-50"
        >
          {isLocatingUser ? (
            <Loader className="h-4 w-4 sm:h-5 sm:w-5 animate-spin text-primary" />
          ) : (
            <LocateFixed className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
          )}
        </Button>

        <Button
          variant="secondary"
          size="icon"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className={cn(
            "h-10 w-10 sm:h-12 sm:w-12 rounded-xl sm:rounded-2xl bg-black/60 backdrop-blur-xl border border-white/10 text-white shadow-2xl transition-all hover:bg-black/80 hover:scale-105",
            isMenuOpen && "bg-primary border-primary/20 text-white"
          )}
        >
          {isMenuOpen ? <X className="h-4 w-4 sm:h-5 sm:w-5" /> : <Layers className="h-4 w-4 sm:h-5 sm:w-5" />}
        </Button>

        {isMenuOpen && (
          <div className="flex flex-col gap-1.5 sm:gap-2 p-1.5 bg-black/70 backdrop-blur-xl border border-white/10 rounded-2xl sm:rounded-[1.5rem] shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            {(Object.entries(THEMES) as [MapTheme, typeof THEMES.dark][]).map(([key, theme]) => (
              <button
                key={key}
                onClick={() => {
                  setCurrentTheme(key);
                  setIsMenuOpen(false);
                }}
                className={cn(
                  "flex items-center gap-3 sm:gap-4 px-3 sm:px-4 py-2 sm:py-3 rounded-xl sm:rounded-2xl text-[10px] sm:text-xs font-bold uppercase tracking-widest transition-all min-w-[140px] sm:min-w-[160px]",
                  currentTheme === key 
                    ? "bg-white text-black shadow-lg" 
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                )}
              >
                <span className={cn(
                  "p-1.5 sm:p-2 rounded-lg sm:rounded-xl",
                  currentTheme === key ? "bg-black/5" : "bg-white/5"
                )}>
                  {theme.icon}
                </span>
                <span className="flex-1 text-left">{theme.label}</span>
                {currentTheme === key && <Check size={14} className="ml-auto" />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── BHK Shortcut Filter Chips (Bottom Center) ──────────────── */}
      <div className="absolute bottom-3 sm:bottom-6 left-1/2 -translate-x-1/2 z-[1000] flex items-center gap-1 sm:gap-1.5 px-2 py-1 sm:py-1.5 bg-black/70 backdrop-blur-xl border border-white/10 rounded-full shadow-2xl max-w-[95%] overflow-x-auto no-scrollbar">
        {BHK_CHIPS.map((chip) => (
          <button
            key={chip.label}
            onClick={() => handleBHKChipClick(chip.label)}
            className={cn(
              "px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[9px] sm:text-[10px] font-black uppercase tracking-wider transition-all duration-200 whitespace-nowrap cursor-pointer",
              activeBHKChip === chip.label
                ? "text-white shadow-lg scale-105"
                : "text-white/60 hover:text-white hover:bg-white/10"
            )}
            style={activeBHKChip === chip.label ? { backgroundColor: chip.color } : {}}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Active filter count badge */}
      {activeBHKChip !== 'All' && (
        <div className="absolute bottom-12 sm:bottom-16 left-1/2 -translate-x-1/2 z-[1000] flex items-center gap-2 px-3 py-1 sm:py-1.5 bg-black/70 backdrop-blur-xl border border-white/10 rounded-full text-[9px] sm:text-[10px] text-white/80 font-bold uppercase tracking-widest shadow-lg whitespace-nowrap">
          <span className="text-white font-black">{filteredProperties.length}</span> properties shown
          <button 
            onClick={() => handleBHKChipClick('All')}
            className="ml-1 p-0.5 rounded-full hover:bg-white/20 transition-colors"
          >
            <X size={10} />
          </button>
        </div>
      )}

      <div ref={mapContainerRef} className="h-full w-full" style={{ background: '#111' }} />

      {/* Plain <style> tag — jsx global doesn't work in Next.js App Router */}
      <style>{`
        .leaflet-container {
          background: #111 !important;
        }
        .theme-dark-map .leaflet-tile {
          filter: invert(100%) hue-rotate(180deg) brightness(95%) contrast(90%);
        }
        .custom-popup .leaflet-popup-content-wrapper {
          background: white;
          color: black;
          border-radius: 20px;
          padding: 0;
          overflow: hidden;
          box-shadow: 0 15px 35px rgba(0,0,0,0.3);
          border: none;
        }
        .custom-popup .leaflet-popup-content {
          margin: 0 !important;
          width: auto !important;
        }
        .custom-popup .leaflet-popup-tip-container {
          margin-top: -1px;
        }
        .custom-popup .leaflet-popup-tip {
          background: white;
          box-shadow: none;
        }
        .custom-popup .leaflet-popup-close-button {
          display: none;
        }
        /* CRITICAL: Override Leaflet's default pointer-events:none on div icons */
        .leaflet-marker-icon,
        .leaflet-marker-shadow {
          pointer-events: auto !important;
        }
        .custom-map-marker {
          cursor: pointer !important;
          pointer-events: auto !important;
          background: transparent !important;
          border: none !important;
        }
        .custom-map-marker .bhk-marker-pill {
          transition: box-shadow 0.15s ease, opacity 0.15s ease;
        }
        .custom-map-marker:hover .bhk-marker-pill {
          box-shadow: 0 4px 16px rgba(0,0,0,0.5) !important;
          opacity: 0.95;
        }
        .user-location-marker {
          z-index: 1001 !important;
          pointer-events: auto !important;
          background: transparent !important;
          border: none !important;
        }
        /* Popup z-index above all map controls */
        .leaflet-popup {
          z-index: 700 !important;
        }
        /* Hover tooltip styling for BHK markers */
        .bhk-tooltip {
          background: white !important;
          border: none !important;
          border-radius: 14px !important;
          box-shadow: 0 8px 28px rgba(0,0,0,0.22) !important;
          padding: 0 !important;
          font-family: inherit;
          pointer-events: auto !important;
          cursor: pointer !important;
        }
        .bhk-tooltip::before {
          border-top-color: white !important;
          border-width: 8px !important;
        }
        .leaflet-tooltip.bhk-tooltip {
          border-radius: 14px !important;
        }
        @keyframes pulse-live {
          0% { transform: scale(0.9); opacity: 0.8; }
          50% { transform: scale(1.15); opacity: 0.3; }
          100% { transform: scale(0.9); opacity: 0.8; }
        }
        @keyframes pulse-live-dot {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
        @keyframes pulse-blue {
          0% { transform: scale(0.6); opacity: 0.8; }
          70% { transform: scale(1.8); opacity: 0; }
          100% { transform: scale(0.6); opacity: 0; }
        }
      `}</style>
    </div>

    {/* PROPERTY CARD MODAL — Rendered outside the map container to avoid stacking context / overflow issues */}
    <Dialog open={!!selectedProperty} onOpenChange={(open) => !open && setSelectedProperty(null)}>
      <DialogContent className="p-0 max-w-sm sm:max-w-md border border-white/10 bg-card shadow-2xl rounded-[2.5rem] overflow-hidden z-[9999] [&>button]:top-4 [&>button]:right-4 [&>button]:z-[10001] [&>button]:bg-black/80 [&>button]:text-white [&>button]:rounded-full [&>button]:h-8 [&>button]:w-8 [&>button]:border [&>button]:border-white/40 [&>button]:shadow-xl [&>button]:hover:scale-110 [&>button]:transition-all">
        <DialogTitle className="sr-only">{selectedProperty?.title || 'Property Card'}</DialogTitle>
        <DialogDescription className="sr-only">Quick preview of selected property card</DialogDescription>
        {selectedProperty && (
          <div className="relative flex flex-col">
            <div className="[&_.group]:hover:translate-y-0 [&_.group]:shadow-none [&_.group]:border-0 [&_.group]:rounded-none">
              <PropertyCard property={selectedProperty} />
            </div>
            <div className="bg-muted/40 px-6 py-2.5 border-t border-border/40 flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  const id = selectedProperty.propertyId || selectedProperty.id;
                  const lType = selectedProperty.listingType;
                  setSelectedProperty(null);
                  navigateToPropertyCard(id, lType);
                }}
                className="text-center text-[11px] text-muted-foreground hover:text-foreground font-bold tracking-wide uppercase py-1 transition-colors"
              >
                Scroll to in listings &darr;
              </button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
    </>
  );
}
