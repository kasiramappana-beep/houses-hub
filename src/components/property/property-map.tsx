
'use client';

/**
 * @fileOverview PROPERTY MAP COMPONENT
 * Step 3-5 Implementation: Leaflet Map with Dark Theme and Categorized Markers.
 * Real-time data streaming from Sale and Rental collections.
 * 
 * FIX: Resolved "Map container already initialized" by ensuring stable client-side 
 * rendering and protecting against double-mounts during Fast Refresh.
 */

import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useFirestore, useCollection, useMemoFirebase } from '@/firebase';
import { collection, query, where } from 'firebase/firestore';
import type { Property } from '@/lib/types';
import { Navigation, Home, Trees } from 'lucide-react';
import { renderToString } from 'react-dom/server';

// Fix for default Leaflet icons in Next.js - Move outside component to run once
if (typeof window !== 'undefined') {
  delete (L.Icon.Default.prototype as any)._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  });
}

// STEP 3: Initial viewport center (Gopalapuram, AP)
const GOPALAPURAM_CENTER: [number, number] = [17.1084, 81.5422];

// STEP 4: Marker Icon SVG Assets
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
      <div style="
        background-color: ${color};
        width: 40px;
        height: 40px;
        border-radius: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        border: 2px solid white;
        transform: rotate(45deg);
      ">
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

/**
 * Utility component to handle map resizing issues when container loads
 */
function MapResizer() {
  const map = useMap();
  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 500);
    return () => clearTimeout(timer);
  }, [map]);
  return null;
}

export function PropertyMap() {
  const firestore = useFirestore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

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

  // Prevent server-side rendering or re-initialization before mount
  if (!mounted) return (
    <div className="h-full w-full bg-muted/20 animate-pulse flex items-center justify-center">
      <span className="text-xs font-black uppercase tracking-widest opacity-50">Initializing Map Engine...</span>
    </div>
  );

  return (
    <div className="h-full w-full relative overflow-hidden">
      <MapContainer 
        center={GOPALAPURAM_CENTER} 
        zoom={14} 
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={false}
        // Unique key ensures clean re-mounts on hydration
        key="property-map-main"
      >
        {/* STEP 3: High-Contrast Dark Theme (Uber Style) */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />
        <MapResizer />

        {allProperties.map((prop) => {
          if (!prop.location) return null;

          // STEP 4: Categorized Marker Rules
          let markerType: 'flat' | 'penthouse' | 'fallback' = 'fallback';
          const isFlatType = prop.registrationType === 'flat' || ['2BHK', '3BHK', '4BHK', '4BHK+'].includes(prop.configuration);
          
          if (prop.registrationType === 'penthouse') {
            markerType = 'penthouse';
          } else if (isFlatType) {
            markerType = 'flat';
          }

          const formatPrice = (price: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(price);
          const priceDisplay = prop.listingType === 'sale' ? formatPrice(prop.salePrice) : `${formatPrice(prop.monthlyRent)}/mo`;

          return (
            <Marker 
              key={prop.id} 
              position={[prop.location.latitude, prop.location.longitude]} 
              icon={createCustomIcon(markerType)}
            >
              {/* STEP 5: Interaction Badge & Polish */}
              <Popup className="custom-popup">
                <div className="p-3 min-w-[200px] space-y-3">
                  <div className="space-y-1">
                    <h4 className="font-bold text-sm uppercase truncate">{prop.title}</h4>
                    <div className="flex items-center gap-2 text-[10px] font-black text-primary uppercase bg-primary/10 px-2 py-0.5 rounded-full w-fit">
                      {prop.configuration} • {prop.registrationType}
                    </div>
                  </div>
                  
                  <div className="text-lg font-black text-foreground">
                    {priceDisplay}
                  </div>

                  <a 
                    href={`https://www.google.com/maps/dir/?api=1&destination=${prop.location.latitude},${prop.location.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full bg-primary text-white text-[10px] font-bold uppercase py-2.5 rounded-lg hover:bg-primary/90 transition-all shadow-md"
                  >
                    <Navigation size={12} />
                    Navigate
                  </a>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* Map CSS Injection for Popups */}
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
          margin: 0;
        }
        .custom-popup .leaflet-popup-tip {
          background: white;
        }
      `}</style>
    </div>
  );
}
