'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { MapPin, Loader, RefreshCw, ExternalLink } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

type LocationStatus = 'loading' | 'success' | 'error' | 'denied' | 'idle';

/**
 * Component to detect and display the user's current physical location in the header.
 * Designed to be a prominent MapPin button.
 */
export function CurrentLocation() {
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [locationName, setLocationName] = useState<string>('Detecting...');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const { toast } = useToast();
  
  const hasCheckedRef = useRef(false);

  const reverseGeocode = useCallback(async (latitude: number, longitude: number, isManual: boolean) => {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=16&addressdetails=1&accept-language=en&email=contact@househub.in`;
      
      const response = await fetch(url, {
        headers: { 'User-Agent': 'HousesHub-PropertyPortal/1.0' },
      });
      
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      
      const data = await response.json();
      const addr = data.address || {};
      
      const area = addr.city || addr.town || addr.municipality || addr.suburb || addr.village || addr.hamlet || addr.neighbourhood || addr.city_district || addr.state_district || 'Andhra Pradesh';
      const state = addr.state || 'Andhra Pradesh';
      const postcode = addr.postcode || '';
      
      const displayName = area;
      const fullSearchTerm = postcode ? `${area}, ${state} ${postcode}` : `${area}, ${state}`;
      
      setLocationName(displayName);
      setStatus('success');
      setCoords({ lat: latitude, lng: longitude });
      
      localStorage.setItem('detected_location', fullSearchTerm);
      localStorage.setItem('detected_coords', JSON.stringify({ lat: latitude, lng: longitude }));
      
      // Dispatch event for other components (like SearchFilters) to listen to
      window.dispatchEvent(new CustomEvent('location_detected', { 
        detail: { name: fullSearchTerm, area: area } 
      }));

      if (isManual) {
        toast({ title: "Location Updated", description: `Identified as ${displayName}` });
      }
    } catch (e) {
      console.error("Location Lookup Error:", e);
      setStatus('error');
      setLocationName('Location Error');
    }
  }, [toast]);

  const fetchLocation = useCallback(async (isManual = false) => {
    setStatus('loading');
    setLocationName('Detecting...');

    if (typeof window === 'undefined' || !navigator.geolocation) {
      setStatus('error');
      setLocationName('Not Supported');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => reverseGeocode(position.coords.latitude, position.coords.longitude, isManual),
      (error) => {
        setStatus('error');
        setLocationName(error.code === error.PERMISSION_DENIED ? 'Access Denied' : 'GPS Timeout');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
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

  return (
    <div className="flex items-center">
      <Button 
        variant="ghost" 
        size="sm" 
        className={cn(
          "h-9 px-3 rounded-full border border-primary/20 bg-primary/5 hover:bg-primary/10 flex items-center gap-2 transition-all group",
          status === 'success' && "border-accent/40 bg-accent/5 shadow-sm"
        )}
        onClick={() => fetchLocation(true)}
        disabled={status === 'loading'}
      >
        {status === 'loading' ? (
          <Loader className="h-4 w-4 animate-spin text-primary shrink-0" />
        ) : (
          <MapPin className={cn(
            "h-4 w-4 shrink-0 transition-transform group-hover:scale-110", 
            status === 'success' ? "text-accent fill-accent/20" : "text-muted-foreground"
          )} />
        )}
        <span className="truncate max-w-[80px] sm:max-w-[120px] text-[10px] sm:text-xs font-bold text-primary uppercase tracking-widest">
          {locationName}
        </span>
      </Button>
    </div>
  );
}
