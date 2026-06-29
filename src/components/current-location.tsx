'use client';

import { useState, useEffect, useCallback } from 'react';
import { MapPin, Loader, AlertTriangle, RefreshCw, ExternalLink } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

type LocationStatus = 'loading' | 'success' | 'error' | 'denied';

export function CurrentLocation() {
  const [status, setStatus] = useState<LocationStatus>('loading');
  const [locationName, setLocationName] = useState<string>('Detecting...');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const { toast } = useToast();

  const fetchLocation = useCallback(() => {
    setStatus('loading');
    setLocationName('Detecting...');

    if (!navigator.geolocation) {
      setStatus('error');
      setLocationName('Not Supported');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          setCoords({ lat: latitude, lng: longitude });
          
          // Using Nominatim for a free reverse geocode
          const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
          if (!response.ok) throw new Error('Lookup failed');
          
          const data = await response.json();
          const addr = data.address;
          
          // Thorough check for administrative levels to catch towns/villages like Gopalapuram
          const city = addr.city || addr.town || addr.village || addr.suburb || addr.hamlet || addr.district;
          const state = addr.state;
          const postcode = addr.postcode;
          
          const displayName = city ? (state ? `${city}, ${state}` : city) : data.display_name.split(',')[0];
          const fullSearchTerm = postcode ? `${displayName} ${postcode}` : displayName;
          
          setLocationName(displayName);
          setStatus('success');
          
          // Store for search filters to use
          localStorage.setItem('detected_location', fullSearchTerm);
          // Dispatch custom event to notify search filters immediately
          window.dispatchEvent(new CustomEvent('location_detected', { detail: fullSearchTerm }));
        } catch (e) {
          console.error("Location lookup error:", e);
          setStatus('error');
          setLocationName('Lookup Failed');
        }
      },
      (error) => {
        console.warn("Geolocation error:", error);
        setStatus(error.code === error.PERMISSION_DENIED ? 'denied' : 'error');
        setLocationName(error.code === error.PERMISSION_DENIED ? 'Access Denied' : 'Unavailable');
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  }, []);

  useEffect(() => {
    // Initial fetch
    fetchLocation();
  }, [fetchLocation]);

  const googleMapsUrl = coords ? `https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}` : '#';

  return (
    <div className="flex items-center gap-1 px-2 py-1 rounded-full border bg-muted/30 text-xs font-medium max-w-[220px] overflow-hidden">
      <div className="flex items-center gap-1.5 truncate">
        {status === 'loading' ? (
          <Loader className="h-3 w-3 animate-spin text-primary" />
        ) : status === 'success' ? (
          <MapPin className="h-3 w-3 text-primary shrink-0" />
        ) : (
          <AlertTriangle className="h-3 w-3 text-destructive shrink-0" />
        )}
        <span className="truncate whitespace-nowrap" title={locationName}>{locationName}</span>
      </div>
      
      <div className="flex items-center gap-0.5 border-l ml-1 pl-1">
        <Button 
          variant="ghost" 
          size="icon" 
          className="h-5 w-5 rounded-full" 
          onClick={fetchLocation}
          disabled={status === 'loading'}
          title="Refresh Location"
        >
          <RefreshCw className={cn("h-2.5 w-2.5", status === 'loading' && "animate-spin")} />
        </Button>
        
        {status === 'success' && (
          <Button variant="ghost" size="icon" className="h-5 w-5 rounded-full" asChild title="Verify on Map">
            <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}
