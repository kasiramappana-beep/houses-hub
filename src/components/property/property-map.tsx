'use client';

/**
 * @fileOverview PROPERTY MAP COMPONENT
 * Step 3-5 Implementation: Native Leaflet Map with Dark Theme and Categorized Markers.
 * Real-time data streaming from Sale and Rental collections.
 * * SAFE CLEANUP FIX: Uses native L.map with a useEffect cleanup function (map.remove())
 * to permanently eliminate "Map container already initialized" errors on re-renders.
 */

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where } from 'firebase/firestore';
import type { Property } from '@/lib/types';
import { Navigation, Home, Trees } from 'lucide-react';
import { renderToString } from 'react-dom/server';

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

// Helper to generate specialized SVG markup for custom conditions
const createCustomIcon = (type: 'flat' | 'penthouse' | 'fallback') => {
  let iconHtml = '';
  let color = '#2179ff'; // Primary Blue

  if (type === 'flat') {
    iconHtml = renderToString(<Home className="w-6 h-6 text-white" fill="currentColor" />);
    color = '#2179ff';
  } else if (type === 'penthouse') {
    iconHtml = renderToString(<Trees className="w-6 h-6 text-white" fill="currentColor" />);
    color = '#FFB347'; // Accent Orange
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
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  // STEP 4: Real-time Data Streaming from both collections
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

  const allProperties = [...(sales || []), ...(rentals || [])];

  // 1. Initialize Map Instance safely once using a native container ref
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // STEP 3: Map Initialization targeting the static element container
    const map = L.map(mapContainerRef.current, {
      center: GOPALAPURAM_CENTER,
      zoom: 14,
      scrollWheelZoom: false,
    });

    // STEP 3: High-Contrast Dark Theme (Uber Style Layout)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/attributions">CARTO</a>',
    }).addTo(map);

    // Dynamic layer group containing reactive document coordinates
    const markersLayer = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    markersLayerRef.current = markersLayer;

    // Handle initial container alignment constraints safely
    setTimeout(() => map.invalidateSize(), 300);

    // CRITICAL LIFECYCLE CLEANUP: Removes instance completely to unlock container ref
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markersLayerRef.current = null;
      }
    };
  }, []);

  // 2. Synchronize markers non-flickeringly whenever collection streams emit updates
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;

    // Clear previous positions cleanly to write updated mutations
    markersLayerRef.current.clearLayers();

    allProperties.forEach((prop) => {
      if (!prop.location?.latitude || !prop.location?.longitude) return;

      // STEP 4: Categorized Marker Rules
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

      // STEP 5: Interactive Popup Badges & Navigation Action Links
      const popupContent = renderToString(
        <div className="p-3 min-w-[200px] space-y-3">
          <div className="space-y-1">
            <h4 className="font-bold text-sm uppercase truncate" style={{ margin: 0, color: 'black' }}>{prop.title}</h4>
            <div className="flex items-center gap-2 text-[10px] font-black text-blue-600 uppercase bg-blue-50 px-2 py-0.5 rounded-full w-fit">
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
            className="flex items-center justify-center gap-2 w-full bg-blue-600 text-white text-[10px] font-bold uppercase py-2.5 rounded-lg hover:bg-blue-700 transition-all shadow-md"
            style={{ textDecoration: 'none', color: 'white' }}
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
  }, [allProperties]);

  return (
    <div className="h-full w-full relative overflow-hidden">
      {/* Static native wrapper with mapContainerRef. 
        Leaflet binds directly here and is cleared explicitly by the hook cleanup.
      */}
      <div ref={mapContainerRef} className="h-full w-full" style={{ background: '#111' }} />

      {/* Map CSS Structural Overrides */}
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
      `}</style>
    </div>
  );
}