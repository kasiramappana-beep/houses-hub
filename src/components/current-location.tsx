'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { MapPin, Loader, AlertTriangle, RefreshCw, ExternalLink } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

type LocationStatus = 'loading' | 'success' | 'error' | 'denied' | 'idle';

/**
 * Component to detect and display the user's current physical location.
 * Optimized for Andhra Pradesh regional identification (Gopalapuram).
 */
export function CurrentLocation() {
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [locationName, setLocationName] = useState<string>('Detecting Location...');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const { toast } = useToast();
  
  const hasCheckedRef = useRef(false);

  // Core Reverse Geocoding Action using OSM Nominatim (CORS-safe)
  const reverseGeocode = useCallback(async (latitude: number, longitude: number, isManual: boolean) => {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=16&addressdetails=1&accept-language=en&email=contact@househub.in`;
      
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'HousesHub-PropertyPortal/1.0',
        },
      });
      
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      
      const data = await response.json();
      const addr = data.address || {};
      
      // Regional priority mapping for accurate town detection in AP
      const area = 
        addr.city || 
        addr.town || 
        addr.municipality || 
        addr.suburb || 
        addr.village || 
        addr.hamlet || 
        addr.neighbourhood || 
        addr.city_district ||
        addr.state_district ||
        'Andhra Pradesh';

      const state = addr.state || 'Andhra Pradesh';
      const postcode = addr.postcode || '';
      
      const displayName = area;
      const fullSearchTerm = postcode ? `${area}, ${state} ${postcode}` : `${area}, ${state}`;
      
      setLocationName(displayName);
      setStatus('success');
      setCoords({ lat: latitude, lng: longitude });
      
      localStorage.setItem('detected_location', fullSearchTerm);
      localStorage.setItem('detected_coords', JSON.stringify({ lat: latitude, lng: longitude }));
      
      // Sync with SearchFilters
      window.dispatchEvent(new CustomEvent('location_detected', { 
        detail: { name: fullSearchTerm, area: area } 
      }));

      if (isManual) {
        toast({
          title: "Location Updated",
          description: `Identified as ${displayName}`,
        });
      }
    } catch (e) {
      console.error("Location Lookup Error:", e);
      setStatus('error');
      setLocationName('Location Error');
    }
  }, [toast]);

  // Main GPS Fetcher with accuracy fallback
  const fetchLocation = useCallback(async (isManual = false) => {
    setStatus('loading');
    setLocationName('Detecting...');

    if (typeof window === 'undefined' || !navigator.geolocation) {
      setStatus('error');
      setLocationName('Not Supported');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        reverseGeocode(position.coords.latitude, position.coords.longitude, isManual);
      },
      (error) => {
        // High accuracy timeout fallback
        if (error.code === error.TIMEOUT || error.code === error.POSITION_UNAVAILABLE) {
          navigator.geolocation.getCurrentPosition(
            (fallbackPosition) => {
              reverseGeocode(fallbackPosition.coords.latitude, fallbackPosition.coords.longitude, isManual);
            },
            (fallbackError) => {
              setStatus('error');
              setLocationName(fallbackError.code === fallbackError.PERMISSION_DENIED ? 'Access Denied' : 'GPS Timeout');
            },
            { enableHighAccuracy: false, timeout: 15000, maximumAge: 10000 }
          );
        } else if (error.code === error.PERMISSION_DENIED) {
          setStatus('denied');
          setLocationName('Access Denied');
        } else {
          setStatus('error');
          setLocationName('GPS Unavailable');
        }
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  }, [reverseGeocode]);

  useEffect(() => {
    if (hasCheckedRef.current) return;
    hasCheckedRef.current = true;

    const cachedLocation = localStorage.getItem('detected_location');
    const cachedCoords = localStorage.getItem('detected_coords');

    if (cachedLocation && cachedCoords) {
      try {
        const parts = cachedLocation.split(',');
        setLocationName(parts[0].trim());
        setCoords(JSON.parse(cachedCoords));
        setStatus('success');
      } catch (err) {
        fetchLocation();
      }
    } else {
      fetchLocation();
    }
  }, [fetchLocation]);

  const googleMapsUrl = coords ? `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}` : '#';

  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-primary/20 bg-primary/5 shadow-sm transition-all hover:bg-primary/10 hover:border-primary/40">
      <div className="flex items-center gap-2 max-w-[120px] sm:max-w-[180px]">
        {status === 'loading' ? (
          <Loader className="h-3.5 w-3.5 animate-spin text-primary shrink-0" />
        ) : status === 'success' ? (
          <MapPin className="h-3.5 w-3.5 text-accent shrink-0" />
        ) : (
          <AlertTriangle className={cn("h-3.5 w-3.5 shrink-0", status === 'denied' ? "text-orange-500" : "text-destructive")} />
        )}
        <span className="truncate text-[11px] sm:text-xs font-bold text-primary uppercase tracking-wider">
          {locationName}
        </span>
      </div>
      
      <div className="flex items-center gap-1 border-l border-primary/20 ml-1 pl-1">
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-6 w-6 rounded-full hover:bg-primary/10" 
          onClick={() => fetchLocation(true)}
          disabled={status === 'loading'}
          title="Refresh GPS"
        >
          <RefreshCw className={cn("h-3 w-3 text-primary", status === 'loading' && "animate-spin")} />
        </Button>
        
        {status === 'success' && (
          <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full hover:bg-primary/10" asChild title="Verify on Map">
            <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3 w-3 text-muted-foreground" />
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}
