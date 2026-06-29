'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { MapPin, Loader, AlertTriangle, RefreshCw, ExternalLink } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

type LocationStatus = 'loading' | 'success' | 'error' | 'denied' | 'idle';

/**
 * Component to detect and display the user's current physical location.
 * Uses the browser Geolocation API and OpenStreetMap Nominatim for reverse geocoding.
 * Refined to prioritize Town/City over Village to match regional identification in Andhra Pradesh.
 */
export function CurrentLocation() {
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [locationName, setLocationName] = useState<string>('Detect Location');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const { toast } = useToast();
  
  // Use a ref to track if automatic detection has already run on initial mount
  const hasCheckedRef = useRef(false);

  const fetchLocation = useCallback(async (isManual = false) => {
    setStatus('loading');
    setLocationName('Detecting...');

    if (!navigator.geolocation) {
      setStatus('error');
      setLocationName('Not Supported');
      return;
    }

    const options = {
      timeout: 15000,          // High timeout for mobile/indoor GPS
      enableHighAccuracy: true,
      maximumAge: 10000        // Allow slightly stale data to speed up repeated requests
    };

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          setCoords({ lat: latitude, lng: longitude });
          
          // Using URL parameters instead of custom headers to bypass browser CORS preflight checks.
          const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=16&addressdetails=1&accept-language=en&email=contact@househub.in`;
          
          const response = await fetch(url);
          
          if (!response.ok) throw new Error(`Location lookup failed with status: ${response.status}`);
          
          const data = await response.json();
          const addr = data.address || {};
          
          // PRIORITY SHIFT: We look for the most relevant administrative area.
          // This ensures that Gopalapuram (Town/City) is preferred over Pedda Marru (Village/Hamlet).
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
          
          // Format the display name (e.g., "Gopalapuram, Andhra Pradesh")
          const displayName = area !== 'Unknown Area' ? `${area}, ${state}` : state;
          const fullSearchTerm = postcode ? `${displayName} ${postcode}` : displayName;
          
          setLocationName(displayName);
          setStatus('success');
          
          // Persist data for the SearchFilters component
          localStorage.setItem('detected_location', fullSearchTerm);
          localStorage.setItem('detected_coords', JSON.stringify({ lat: latitude, lng: longitude }));
          
          // Global event to notify other components instantly
          window.dispatchEvent(new CustomEvent('location_detected', { 
            detail: { name: fullSearchTerm, area: area } 
          }));

          if (isManual) {
            toast({
              title: "Location Updated",
              description: `Currently in: ${area}`,
            });
          }
        } catch (e) {
          console.error("Nominatim Reverse Geocoding Error:", e);
          setStatus('error');
          setLocationName('Lookup Failed');
        }
      },
      (error) => {
        console.warn("Geolocation API Error:", error);
        if (error.code === error.PERMISSION_DENIED) {
          setStatus('denied');
          setLocationName('Access Denied');
        } else if (error.code === error.TIMEOUT) {
          setStatus('error');
          setLocationName('GPS Timeout');
        } else {
          setStatus('error');
          setLocationName('GPS Unavailable');
        }
      },
      options
    );
  }, [toast]);

  useEffect(() => {
    if (hasCheckedRef.current) return;
    hasCheckedRef.current = true;

    const cachedLocation = localStorage.getItem('detected_location');
    const cachedCoords = localStorage.getItem('detected_coords');

    if (cachedLocation && cachedCoords) {
      try {
        // Show just the city/town part from cache
        const areaName = cachedLocation.split(',')[0];
        setLocationName(areaName || cachedLocation);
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
    <div className="flex items-center gap-1 px-3 py-1.5 rounded-full border bg-muted/30 text-xs font-medium max-w-[260px] overflow-hidden transition-all hover:bg-muted/50">
      <div className="flex items-center gap-1.5 truncate">
        {status === 'loading' ? (
          <Loader className="h-3.5 w-3.5 animate-spin text-primary shrink-0" />
        ) : status === 'success' ? (
          <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
        ) : (
          <AlertTriangle className={cn("h-3.5 w-3.5 shrink-0", status === 'denied' ? "text-orange-500" : "text-destructive")} />
        )}
        <span className="truncate whitespace-nowrap" title={locationName}>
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