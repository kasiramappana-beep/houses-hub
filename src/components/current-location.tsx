'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { MapPin, Loader, AlertTriangle, RefreshCw, ExternalLink } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

type LocationStatus = 'loading' | 'success' | 'error' | 'denied' | 'idle';

/**
 * Component to detect and display the user's current physical location.
 * Uses an adaptive high/low accuracy fallback layer for Geolocation,
 * and standard URL-identified parameters for OpenStreetMap Nominatim.
 */
export function CurrentLocation() {
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [locationName, setLocationName] = useState<string>('Detect Location');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const { toast } = useToast();
  
  const hasCheckedRef = useRef(false);

  // Core Reverse Geocoding Action
  const reverseGeocode = useCallback(async (latitude: number, longitude: number, isManual: boolean) => {
    try {
      // Safe parameterized query completely free of forbidden browser header overrides
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=16&addressdetails=1&accept-language=en&email=contact@househub.in`;
      
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      
      const data = await response.json();
      const addr = data.address || {};
      
      // Andhra Pradesh regional priority structural fallback mapping
      // Priorities Town/City first to ensure Gopalapuram is captured correctly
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
        'Unknown Area';

      const state = addr.state || 'Andhra Pradesh';
      const postcode = addr.postcode || '';
      
      const displayName = area !== 'Unknown Area' ? `${area}, ${state}` : state;
      const fullSearchTerm = postcode ? `${displayName} ${postcode}` : displayName;
      
      setLocationName(displayName);
      setStatus('success');
      setCoords({ lat: latitude, lng: longitude });
      
      localStorage.setItem('detected_location', fullSearchTerm);
      localStorage.setItem('detected_coords', JSON.stringify({ lat: latitude, lng: longitude }));
      
      // Notify other components (like SearchFilters) about the new location
      window.dispatchEvent(new CustomEvent('location_detected', { 
        detail: { name: fullSearchTerm, area: area } 
      }));

      if (isManual) {
        toast({
          title: "Location Updated",
          description: `Detected area: ${displayName}`,
        });
      }
    } catch (e) {
      console.error("Nominatim Lookup Error:", e);
      setStatus('error');
      setLocationName('Lookup Failed');
    }
  }, [toast]);

  // Main Orchestrator using Adaptive Geolocation fallbacks
  const fetchLocation = useCallback(async (isManual = false) => {
    setStatus('loading');
    setLocationName('Detecting...');

    if (typeof window === 'undefined' || !navigator.geolocation) {
      setStatus('error');
      setLocationName('Not Supported');
      return;
    }

    // Tier 1: Try High Accuracy with a safe, relaxed timeout window
    navigator.geolocation.getCurrentPosition(
      (position) => {
        reverseGeocode(position.coords.latitude, position.coords.longitude, isManual);
      },
      (error) => {
        // Tier 2 Fallback: If High Accuracy times out or lacks hardware support, fallback to cell/IP towers immediately
        if (error.code === error.TIMEOUT || error.code === error.POSITION_UNAVAILABLE) {
          console.warn("High accuracy timed out or unavailable. Falling back to fast network estimation...");
          
          navigator.geolocation.getCurrentPosition(
            (fallbackPosition) => {
              reverseGeocode(fallbackPosition.coords.latitude, fallbackPosition.coords.longitude, isManual);
            },
            (fallbackError) => {
              console.error("All Geolocation pathways exhausted:", fallbackError);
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
        setLocationName(parts[0] || cachedLocation);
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
    <div className="flex items-center gap-1 px-3 py-1.5 rounded-full border bg-background/50 shadow-sm text-xs font-bold max-w-[220px] overflow-hidden transition-all hover:bg-muted/50 hover:border-primary/50">
      <div className="flex items-center gap-1.5 truncate">
        {status === 'loading' ? (
          <Loader className="h-3.5 w-3.5 animate-spin text-primary shrink-0" />
        ) : status === 'success' ? (
          <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
        ) : (
          <AlertTriangle className={cn("h-3.5 w-3.5 shrink-0", status === 'denied' ? "text-orange-500" : "text-destructive")} />
        )}
        <span className="truncate whitespace-nowrap text-primary" title={locationName}>
          {locationName}
        </span>
      </div>
      
      <div className="flex items-center gap-0.5 border-l ml-2 pl-2">
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-7 w-7 rounded-full hover:bg-primary/10" 
          onClick={() => fetchLocation(true)}
          disabled={status === 'loading'}
          title="Refresh Location"
        >
          <RefreshCw className={cn("h-3.5 w-3.5", status === 'loading' && "animate-spin text-primary")} />
        </Button>
        
        {status === 'success' && (
          <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full hover:bg-primary/10" asChild title="Verify on Map">
            <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}
