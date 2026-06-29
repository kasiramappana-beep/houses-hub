'use client';

import { useState, useEffect, useCallback } from 'react';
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

  const fetchLocation = useCallback(async (isManual = false) => {
    setStatus('loading');
    setLocationName('Detecting...');

    if (!navigator.geolocation) {
      setStatus('error');
      setLocationName('Not Supported');
      return;
    }

    const options = {
      timeout: 10000,
      enableHighAccuracy: true,
      maximumAge: 0
    };

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          setCoords({ lat: latitude, lng: longitude });
          
          // Using Nominatim for reverse geocoding.
          // Zoom level 14-16 is often better for "Town" level detection than Zoom 18.
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=16&addressdetails=1`,
            { headers: { 'Accept-Language': 'en' } }
          );
          
          if (!response.ok) throw new Error('Location lookup failed');
          
          const data = await response.json();
          const addr = data.address || {};
          
          // PRIORITY SHIFT: We look for Town/City/Municipality first.
          // This prevents picking up a tiny hamlet like "Pedda Marru" if "Gopalapuram" is the Town.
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
          
          // Persist data for the SearchFilters component
          localStorage.setItem('detected_location', fullSearchTerm);
          localStorage.setItem('detected_coords', JSON.stringify({ lat: latitude, lng: longitude }));
          
          // Dispatch custom event for real-time UI updates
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
          console.error("Location lookup error:", e);
          setStatus('error');
          setLocationName('Lookup Failed');
        }
      },
      (error) => {
        console.warn("Geolocation error:", error);
        if (error.code === error.PERMISSION_DENIED) {
          setStatus('denied');
          setLocationName('Access Denied');
        } else {
          setStatus('error');
          setLocationName('GPS Timeout');
        }
      },
      options
    );
  }, [toast]);

  useEffect(() => {
    fetchLocation();
  }, [fetchLocation]);

  const googleMapsUrl = coords ? `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}` : '#';

  return (
    <div className="flex items-center gap-1 px-2 py-1 rounded-full border bg-muted/30 text-xs font-medium max-w-[240px] overflow-hidden transition-all hover:bg-muted/50">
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
      
      <div className="flex items-center gap-0.5 border-l ml-1 pl-1">
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-6 w-6 rounded-full hover:bg-primary/10" 
          onClick={() => fetchLocation(true)}
          disabled={status === 'loading'}
          title="Refresh Location"
        >
          <RefreshCw className={cn("h-3 w-3", status === 'loading' && "animate-spin text-primary")} />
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
