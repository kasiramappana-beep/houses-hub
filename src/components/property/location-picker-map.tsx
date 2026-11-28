'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { 
  RefreshCw, 
  MapPin, 
  CheckCircle2, 
  Loader, 
  Crosshair
} from 'lucide-react';
import { cn } from '@/lib/utils';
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

// Coordinate validator ensuring numbers are finite and within physical bounds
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

// Default regional center: Bhimavaram / West Godavari, Andhra Pradesh
const DEFAULT_CENTER: [number, number] = [16.5449, 81.5212];

const createLivePinIcon = () => {
  return L.divIcon({
    className: 'live-location-pin',
    html: `
      <div style="position: relative; display: flex; flex-direction: column; align-items: center; transform: translate(-50%, -100%);">
        <div style="position: absolute; width: 44px; height: 44px; top: -6px; background: rgba(16, 185, 129, 0.35); border-radius: 50%; animation: pulse-live-ring 2s infinite; pointer-events: none;"></div>
        <div style="width: 32px; height: 32px; background: #10b981; border: 3px solid white; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); box-shadow: 0 4px 12px rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center;">
          <div style="width: 10px; height: 10px; background: white; border-radius: 50%; transform: rotate(45deg);"></div>
        </div>
        <div style="margin-top: 4px; background: #10b981; color: white; font-size: 9px; font-weight: 900; letter-spacing: 0.5px; padding: 2px 6px; border-radius: 6px; text-transform: uppercase; box-shadow: 0 2px 6px rgba(0,0,0,0.3); border: 1px solid white; white-space: nowrap;">
          LIVE VIEW PIN
        </div>
      </div>
      <style>
        @keyframes pulse-live-ring {
          0% { transform: scale(0.6); opacity: 0.9; }
          70% { transform: scale(1.6); opacity: 0; }
          100% { transform: scale(0.6); opacity: 0; }
        }
      </style>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
};

export interface LocationPickerMapProps {
  initialCoords?: { lat: number; lng: number } | null;
  initialAddress?: string;
  onLocationSelect: (data: { lat: number; lng: number; address: string }) => void;
  className?: string;
}

export function LocationPickerMap({
  initialCoords,
  initialAddress = '',
  onLocationSelect,
  className,
}: LocationPickerMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lng: number }>(
    initialCoords || { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] }
  );
  const [resolvedAddress, setResolvedAddress] = useState<string>(initialAddress);
  const [isLocating, setIsLocating] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const { toast } = useToast();

  // Reverse geocode lat/lng to formatted address
  const reverseGeocode = useCallback(async (lat: number, lng: number) => {
    setIsGeocoding(true);
    try {
      const url = `/api/reverse-geocode?lat=${lat}&lng=${lng}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Reverse geocode request failed');
      const data = await res.json();
      const formatted = data.name || (data.area ? `${data.area}, Andhra Pradesh` : `Location at ${lat.toFixed(4)}, ${lng.toFixed(4)}`);
      
      setResolvedAddress(formatted);
      onLocationSelect({ lat, lng, address: formatted });
      return formatted;
    } catch (err) {
      console.warn('Reverse geocode error:', err);
      const fallback = resolvedAddress || `Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
      setResolvedAddress(fallback);
      onLocationSelect({ lat, lng, address: fallback });
      return fallback;
    } finally {
      setIsGeocoding(false);
    }
  }, [onLocationSelect, resolvedAddress]);

  // Update marker position on map
  const updateMarker = useCallback((lat: number, lng: number, flyTo = false) => {
    if (!isFiniteCoordinate(lat, lng)) return;
    setCurrentCoords({ lat, lng });

    if (mapInstanceRef.current) {
      if (flyTo) {
        mapInstanceRef.current.flyTo([lat, lng], 16, { duration: 1 });
      }

      if (!markerRef.current) {
        const marker = L.marker([lat, lng], {
          icon: createLivePinIcon(),
          draggable: true,
        }).addTo(mapInstanceRef.current);

        marker.on('dragend', async () => {
          const pos = marker.getLatLng();
          if (isFiniteCoordinate(pos.lat, pos.lng)) {
            setCurrentCoords({ lat: pos.lat, lng: pos.lng });
            await reverseGeocode(pos.lat, pos.lng);
          }
        });

        markerRef.current = marker;
      } else {
        markerRef.current.setLatLng([lat, lng]);
      }
    }
  }, [reverseGeocode]);

  // Fetch current device GPS location with round reload button
  const handleFetchCurrentLocation = useCallback(() => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      toast({
        title: 'Geolocation Not Supported',
        description: 'Your browser does not support automatic location detection.',
        variant: 'destructive',
      });
      return;
    }

    setIsLocating(true);

    const onSuccess = async (pos: GeolocationPosition) => {
      const { latitude, longitude } = pos.coords;
      updateMarker(latitude, longitude, true);
      const addr = await reverseGeocode(latitude, longitude);

      if (typeof window !== 'undefined') {
        localStorage.setItem('detected_location', addr);
        localStorage.setItem('detected_coords', JSON.stringify({ lat: latitude, lng: longitude }));
      }

      toast({
        title: 'Current Location Updated',
        description: `Marked at ${addr.split(',')[0]} (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`,
      });
      setIsLocating(false);
    };

    const fallbackToIP = async () => {
      try {
        const res = await fetch('/api/ip-location');
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.coords) {
            updateMarker(data.coords.lat, data.coords.lng, true);
            const addr = data.name;
            setResolvedAddress(addr);
            onLocationSelect({ lat: data.coords.lat, lng: data.coords.lng, address: addr });
            if (typeof window !== 'undefined') {
              localStorage.setItem('detected_location', addr);
              localStorage.setItem('detected_coords', JSON.stringify({ lat: data.coords.lat, lng: data.coords.lng }));
            }
            toast({
              title: 'Location Centered',
              description: `Marked at ${addr.split(',')[0]}`,
            });
            return;
          }
        }
      } catch (err) {
        console.warn('IP fallback failed:', err);
      }
      toast({
        title: 'Location Unavailable',
        description: 'Could not access GPS. You can click anywhere on the map to pin manually.',
        variant: 'destructive',
      });
    };

    if (typeof window === 'undefined' || !navigator.geolocation) {
      fallbackToIP().finally(() => setIsLocating(false));
      return;
    }

    const tryStandardAccuracy = () => {
      navigator.geolocation.getCurrentPosition(
        onSuccess,
        async () => {
          await fallbackToIP();
          setIsLocating(false);
        },
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
      );
    };

    navigator.geolocation.getCurrentPosition(
      onSuccess,
      async (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          await fallbackToIP();
          setIsLocating(false);
        } else {
          tryStandardAccuracy();
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  }, [onLocationSelect, reverseGeocode, toast, updateMarker]);

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    // Check if cached coordinates exist
    let startLat = DEFAULT_CENTER[0];
    let startLng = DEFAULT_CENTER[1];

    if (initialCoords?.lat && initialCoords?.lng) {
      startLat = initialCoords.lat;
      startLng = initialCoords.lng;
    } else if (typeof window !== 'undefined') {
      const cached = localStorage.getItem('detected_coords');
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (parsed.lat && parsed.lng) {
            startLat = parsed.lat;
            startLng = parsed.lng;
          }
        } catch (_) {}
      }
    }

    const map = L.map(mapContainerRef.current, {
      center: [startLat, startLng],
      zoom: 15,
      zoomControl: false,
      scrollWheelZoom: false, // Prevents accidental page-scroll trap on laptop
      tap: false, // Disables tap emulation to ensure reliable touch on mobile & Windows touch devices
      touchZoom: true,
    } as any);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // OpenStreetMap standard tile layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      crossOrigin: true,
    }).addTo(map);

    // Setup initial marker
    const marker = L.marker([startLat, startLng], {
      icon: createLivePinIcon(),
      draggable: true,
    }).addTo(map);

    marker.on('dragend', async () => {
      const pos = marker.getLatLng();
      if (isFiniteCoordinate(pos.lat, pos.lng)) {
        setCurrentCoords({ lat: pos.lat, lng: pos.lng });
        await reverseGeocode(pos.lat, pos.lng);
      }
    });

    // Click anywhere on map to reposition pin
    map.on('click', async (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      if (!isFiniteCoordinate(lat, lng)) return;
      marker.setLatLng([lat, lng]);
      setCurrentCoords({ lat, lng });
      await reverseGeocode(lat, lng);
    });

    mapInstanceRef.current = map;
    markerRef.current = marker;
    setCurrentCoords({ lat: startLat, lng: startLng });

    // Invalidate size to ensure clean rendering inside dynamic view
    setTimeout(() => {
      if (mapInstanceRef.current) {
        try {
          map.invalidateSize();
        } catch (_) {}
      }
    }, 200);

    return () => {
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.off();
          mapInstanceRef.current.remove();
        } catch (_) {}
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
  }, [initialCoords, reverseGeocode]);

  return (
    <div className={cn("space-y-3 rounded-xl border border-emerald-500/40 bg-card p-3 shadow-md", className)}>
      {/* Header Bar with Status and Round Reload/Fetch Button */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <MapPin className="h-4 w-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
              Live Property Location
              <span className="inline-flex items-center gap-1 bg-emerald-500 text-white text-[9px] font-black uppercase px-2 py-0.5 rounded-full tracking-wider">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
                Live Map
              </span>
            </h4>
            <p className="text-[11px] text-muted-foreground">
              Click anywhere on the map or drag the pin to mark your property
            </p>
          </div>
        </div>

        {/* Round reload and update button */}
        <button
          type="button"
          onClick={handleFetchCurrentLocation}
          disabled={isLocating}
          className="group relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/25 dark:text-emerald-400 shadow-sm transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
          title="Reload and update current GPS location"
        >
          <RefreshCw className={cn("h-4 w-4 transition-transform", isLocating && "animate-spin")} />
          <span className="sr-only">Reload Current GPS Location</span>
        </button>
      </div>

      {/* Map View Canvas */}
      <div className="relative h-64 w-full overflow-hidden rounded-lg border border-border bg-muted">
        <div ref={mapContainerRef} className="h-full w-full z-0" />

        {/* Floating Quick Action: Center / Fetch GPS on Map */}
        <div className="absolute top-2.5 right-2.5 z-[1000] flex flex-col gap-1.5">
          <button
            type="button"
            onClick={handleFetchCurrentLocation}
            disabled={isLocating}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-background/90 text-foreground shadow-md backdrop-blur-sm border border-border/80 hover:bg-accent hover:text-accent-foreground transition-all disabled:opacity-50"
            title="Fetch GPS and center pin"
          >
            {isLocating ? (
              <Loader className="h-4 w-4 animate-spin text-emerald-500" />
            ) : (
              <Crosshair className="h-4 w-4 text-emerald-500" />
            )}
          </button>
        </div>

        {/* Loading overlay during geocoding */}
        {isGeocoding && (
          <div className="absolute bottom-2 left-2 z-[1000] flex items-center gap-1.5 rounded-md bg-background/90 px-2.5 py-1 text-[10px] font-medium text-foreground shadow-sm backdrop-blur-sm border border-border">
            <Loader className="h-3 w-3 animate-spin text-emerald-500" />
            <span>Resolving address...</span>
          </div>
        )}
      </div>

      {/* Selected Coordinates & Address Footer */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 rounded-lg bg-muted/40 p-2.5 text-xs border border-border/40">
        <div className="flex items-center gap-1.5 truncate">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
          <span className="truncate text-foreground font-medium">
            {resolvedAddress || 'Click map to mark property address'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0 text-[10px] text-muted-foreground font-mono bg-background/80 px-2 py-0.5 rounded border border-border/50">
          <span>LAT: {currentCoords.lat.toFixed(5)}</span>
          <span>•</span>
          <span>LNG: {currentCoords.lng.toFixed(5)}</span>
        </div>
      </div>
    </div>
  );
}
