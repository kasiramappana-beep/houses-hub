'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { MapPin, Loader, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

type LocationStatus = 'loading' | 'success' | 'error' | 'denied' | 'idle';

/**
 * CURRENT LOCATION COMPONENT
 * Functional MapPin button displayed in the absolute top-right corner.
 * Detects user location and syncs it with search filters and the map.
 * Enhanced for Step 1: Includes Village, District, and State with LTR Scrolling.
 */
export function CurrentLocation() {
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [locationName, setLocationName] = useState<string>('Detecting...');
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
      
      // Village/Town identification - specific for Andhra Pradesh context
      const area = addr.city || addr.town || addr.municipality || addr.suburb || addr.village || addr.hamlet || addr.neighbourhood || addr.city_district || 'Andhra Pradesh';
      const district = addr.state_district || addr.county || '';
      const state = addr.state || 'Andhra Pradesh';
      const postcode = addr.postcode || '';
      
      // Full string including village, district, and state
      const displayName = district 
        ? `${area}, ${district}, ${state}` 
        : `${area}, ${state}`;
        
      const fullSearchTerm = postcode ? `${displayName} ${postcode}` : displayName;
      
      setLocationName(displayName);
      setStatus('success');
      
      localStorage.setItem('detected_location', fullSearchTerm);
      localStorage.setItem('detected_coords', JSON.stringify({ lat: latitude, lng: longitude }));
      
      // Global Broadcast: Notify Map, SearchFilters and other components
      window.dispatchEvent(new CustomEvent('location_detected', { 
        detail: { 
          name: fullSearchTerm, 
          area: area,
          coords: { lat: latitude, lng: longitude }
        } 
      }));

      if (isManual) {
        toast({ title: "Location Updated", description: `You are in ${area}` });
      }
    } catch (e) {
      console.error("Location Lookup Error:", e);
      setStatus('error');
      setLocationName('Error');
    }
  }, [toast]);

  const fetchLocation = useCallback(async (isManual = false) => {
    setStatus('loading');
    setLocationName('Detecting...');

    if (typeof window === 'undefined' || !navigator.geolocation) {
      setStatus('error');
      setLocationName('Unsupported');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => reverseGeocode(position.coords.latitude, position.coords.longitude, isManual),
      (error) => {
        setStatus('error');
        setLocationName(error.code === error.PERMISSION_DENIED ? 'Denied' : 'Timeout');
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
        setLocationName(cachedLocation);
        setStatus('success');
        const coords = JSON.parse(cachedCoords);
        window.dispatchEvent(new CustomEvent('location_detected', { 
          detail: { 
            name: cachedLocation, 
            coords: coords 
          } 
        }));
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
          "h-10 px-4 rounded-full border border-primary/40 bg-primary/10 hover:bg-primary/20 flex items-center gap-3 transition-all group shadow-sm",
          status === 'success' && "border-accent/50 bg-accent/10"
        )}
        onClick={() => fetchLocation(true)}
        disabled={status === 'loading'}
      >
        {status === 'loading' ? (
          <Loader className="h-4 w-4 animate-spin text-primary" />
        ) : (
          <MapPin className={cn(
            "h-4 w-4 transition-transform group-hover:scale-125", 
            status === 'success' ? "text-accent fill-accent/20" : "text-primary"
          )} />
        )}
        
        <div className="flex flex-col items-start leading-none text-left overflow-hidden">
          <span className="text-[10px] font-black uppercase tracking-[0.1em] text-muted-foreground opacity-90">Location</span>
          <div className="w-[120px] sm:w-[200px] overflow-hidden whitespace-nowrap">
            <div className="inline-block animate-marquee-ltr whitespace-nowrap text-xs font-black text-foreground">
              <span className="mr-8">{locationName}</span>
              <span className="mr-8">{locationName}</span>
            </div>
          </div>
        </div>
        
        <RefreshCw className={cn(
          "h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity ml-1",
          status === 'loading' && "animate-spin"
        )} />
      </Button>
    </div>
  );
}