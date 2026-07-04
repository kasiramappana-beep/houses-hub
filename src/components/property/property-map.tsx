'use client';

/**
 * @fileOverview PROPERTY MAP COMPONENT
 * Step 3-5 Implementation: Native Leaflet Map with Dynamic Theme Switching.
 * Real-time data streaming from Sale and Rental collections.
 * Feature: Reactive Marker Filtering based on URL search parameters.
 * Corrected popup styling for high contrast in all themes.
 */

import React, { useEffect, useRef, useState, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where } from 'firebase/firestore';
import type { Property } from '@/lib/types';
import { Navigation, Home, Trees, Moon, Sun, Globe, Check, Layers, X } from 'lucide-react';
import { renderToString } from 'react-dom/server';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useSearchParams } from 'next/navigation';

// Fix default asset paths for Leaflet markers in Next.js SSR environment
if (typeof window !== 'undefined') {
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  });
}

const GOPALAPURAM_CENTER: [number, number] = [17.1084, 81.5422];

type MapTheme = 'dark' | 'light' | 'satellite';

const THEMES: Record<MapTheme, { url: string; label: string; icon: React.ReactNode }> = {
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    label: 'Dark Mode',
    icon: <Moon size={16} />,
  },
  light: {
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    label: 'Light Mode',
    icon: <Sun size={16} />,
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    label: 'Satellite',
    icon: <Globe size={16} />,
  },
};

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

const createCustomIcon = (type: 'flat' | 'penthouse' | 'fallback') => {
  let iconHtml = '';
  let color = '#2179ff';

  if (type === 'flat') {
    iconHtml = renderToString(<Home className="w-6 h-6 text-white" fill="currentColor" />);
    color = '#2179ff';
  } else if (type === 'penthouse') {
    iconHtml = renderToString(<Trees className="w-6 h-6 text-white" fill="currentColor" />);
    color = '#FFB347';
  } else {
    iconHtml = '<div class="w-3 h-3 bg-white rounded-full"></div>';
    color = '#94a3b8';
  }

  return L.divIcon({
    className: 'custom-map-marker',
    html: `
      <div style="background-color: ${color}; width: 40px; height: 40px; border-radius: 12px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(0,0,0,0.3); border: 2px solid white; transform: rotate(45deg);">
        <div style="transform: rotate(-45deg); display: flex; align-items: center; justify-content: center;">
          ${iconHtml}
        </div>
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 40],
    popupAnchor: [0, -40],
  });
};

export function PropertyMap() {
  const firestore = useFirestore();
  const searchParams = useSearchParams();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  
  const [currentTheme, setCurrentTheme] = useState<MapTheme>('dark');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Sync filters from URL
  const locationFilter = searchParams.get('location')?.toLowerCase() || '';
  const typesFilter = searchParams.get('types')?.split(',') || [];
  const maxPriceFilter = searchParams.get('maxPrice') ? parseInt(searchParams.get('maxPrice')!) : null;
  const modeFilter = searchParams.get('mode') || 'sale';

  const saleQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'sale_properties'), where('status', '==', 'available'));
  }, [firestore]);

  const rentalQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return query(collection(firestore, 'rental_properties'), where('status', '==', 'available'));
  }, [firestore]);

  const { data: sales } = useCollection<Property>(saleQuery);
  const { data: rentals } = useCollection<Property>(rentalQuery);

  const allProperties = useMemo(() => [...(sales || []), ...(rentals || [])], [sales, rentals]);

  // Reactive filtering logic for markers
  const filteredProperties = useMemo(() => {
    return allProperties.filter(prop => {
      // 1. Mode check (if specified in search, only show matching listing types)
      if (searchParams.get('mode') && prop.listingType !== searchParams.get('mode')) return false;

      // 2. Location check (Step 2 Schema: addressString)
      const matchesLocation = !locationFilter || (prop.addressString || '').toLowerCase().includes(locationFilter);
      
      // 3. Type check (Step 2 Schema: registrationType)
      const matchesType = typesFilter.length === 0 || typesFilter.includes(prop.registrationType);
      
      // 4. Price check
      let matchesPrice = true;
      if (maxPriceFilter !== null) {
        const price = prop.listingType === 'sale' ? prop.salePrice : prop.monthlyRent;
        matchesPrice = price <= maxPriceFilter;
      }
      
      return matchesLocation && matchesType && matchesPrice;
    });
  }, [allProperties, locationFilter, typesFilter, maxPriceFilter, searchParams]);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: GOPALAPURAM_CENTER,
      zoom: 14,
      scrollWheelZoom: false,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const tileLayer = L.tileLayer(THEMES[currentTheme].url, {
      attribution: '© OpenStreetMap, © CARTO',
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    tileLayerRef.current = tileLayer;
    markersLayerRef.current = markersLayer;

    const cached = localStorage.getItem('detected_coords');
    if (cached) {
      try { 
        const coords = JSON.parse(cached);
        setUserCoords(coords);
        map.setView([coords.lat, coords.lng], 15);
      } catch (e) {
        console.error("Error loading cached location:", e);
      }
    }

    const handleLocationDetected = (e: Event) => {
      const { coords } = (e as CustomEvent).detail;
      if (coords && coords.lat && coords.lng) {
        setUserCoords(coords);
        if (mapInstanceRef.current) {
          mapInstanceRef.current.setView([coords.lat, coords.lng], 15, { animate: true });
        }
      }
    };

    window.addEventListener('location_detected', handleLocationDetected);
    setTimeout(() => map.invalidateSize(), 300);

    return () => {
      window.removeEventListener('location_detected', handleLocationDetected);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        tileLayerRef.current = null;
        markersLayerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (tileLayerRef.current) {
      tileLayerRef.current.setUrl(THEMES[currentTheme].url);
    }
  }, [currentTheme]);

  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();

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

    filteredProperties.forEach((prop) => {
      if (!prop.location?.latitude || !prop.location?.longitude) return;

      let markerType: 'flat' | 'penthouse' | 'fallback' = 'fallback';
      const isFlatType = prop.registrationType === 'flat' || ['2BHK', '3BHK', '4BHK'].includes(prop.configuration);
      
      if (prop.registrationType === 'penthouse') {
        markerType = 'penthouse';
      } else if (isFlatType) {
        markerType = 'flat';
      }

      const formatPrice = (price: number) => 
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(price);
      
      const priceDisplay = prop.listingType === 'sale' 
        ? formatPrice(prop.salePrice) 
        : `${formatPrice(prop.monthlyRent)}/mo`;

      const popupContent = renderToString(
        <div className="p-3 min-w-[200px] space-y-3">
          <div className="space-y-1">
            <h4 className="font-bold text-sm uppercase truncate m-0 text-black">{prop.title}</h4>
            <div className="flex items-center gap-2 text-[10px] font-black text-primary uppercase bg-blue-50 px-2 py-0.5 rounded-full w-fit">
              {prop.configuration} • {prop.registrationType}
            </div>
          </div>
          <div className="text-lg font-black text-gray-900">
            {priceDisplay}
          </div>
          <a 
            href={`https://www.google.com/maps/search/?api=1&query=${prop.location.latitude},${prop.location.longitude}`}
            target="_blank" 
            rel="noopener noreferrer" 
            className="flex items-center justify-center gap-2 w-full bg-primary text-primary-foreground text-[10px] font-bold uppercase py-2.5 rounded-lg hover:opacity-90 transition-all shadow-md no-underline"
            style={{ color: 'white', backgroundColor: 'hsl(var(--primary))' }}
          >
            <Navigation size={12} /> Navigate
          </a>
        </div>
      );

      L.marker([prop.location.latitude, prop.location.longitude], {
        icon: createCustomIcon(markerType),
      })
        .bindPopup(popupContent, { className: 'custom-popup' })
        .addTo(markersLayerRef.current!);
    });
  }, [filteredProperties, userCoords]);

  return (
    <div className="h-full w-full relative overflow-hidden group/map">
      <div className="absolute top-6 right-6 z-[1000] flex flex-col items-end gap-3">
        <Button
          variant="secondary"
          size="icon"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className={cn(
            "h-12 w-12 rounded-2xl bg-black/60 backdrop-blur-xl border border-white/10 text-white shadow-2xl transition-all hover:bg-black/80 hover:scale-105",
            isMenuOpen && "bg-primary border-primary/20 text-white"
          )}
        >
          {isMenuOpen ? <X size={20} /> : <Layers size={20} />}
        </Button>

        {isMenuOpen && (
          <div className="flex flex-col gap-2 p-1.5 bg-black/60 backdrop-blur-xl border border-white/10 rounded-[1.5rem] shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            {(Object.entries(THEMES) as [MapTheme, typeof THEMES.dark][]).map(([key, theme]) => (
              <button
                key={key}
                onClick={() => {
                  setCurrentTheme(key);
                  setIsMenuOpen(false);
                }}
                className={cn(
                  "flex items-center gap-4 px-4 py-3 rounded-2xl text-xs font-bold uppercase tracking-widest transition-all min-w-[160px]",
                  currentTheme === key 
                    ? "bg-white text-black shadow-lg" 
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                )}
              >
                <span className={cn(
                  "p-2 rounded-xl",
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

      <div ref={mapContainerRef} className="h-full w-full" style={{ background: '#111' }} />

      <style jsx global>{`
        .leaflet-container {
          background: #111 !important;
        }
        .custom-popup .leaflet-popup-content-wrapper {
          background: white;
          color: black;
          border-radius: 16px;
          padding: 0;
          overflow: hidden;
          box-shadow: 0 10px 25px rgba(0,0,0,0.2);
        }
        .custom-popup .leaflet-popup-content {
          margin: 0 !important;
        }
        .custom-popup .leaflet-popup-tip {
          background: white;
        }
        .custom-map-marker {
          transition: transform 0.2s ease-out;
        }
        .custom-map-marker:hover {
          transform: scale(1.1) !important;
          z-index: 1000 !important;
        }
        .user-location-marker {
          z-index: 1001 !important;
        }
      `}</style>
    </div>
  );
}
