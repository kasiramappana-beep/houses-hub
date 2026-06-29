'use client';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, SlidersHorizontal, MapPin, IndianRupee, Building2, LocateFixed, Loader } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuCheckboxItem,
} from '@/components/ui/dropdown-menu';
import { Slider } from '@/components/ui/slider';
import { propertyTypes } from '@/lib/data-options';
import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';

/**
 * Search and Filter component for the homepage.
 * Includes integrated GPS location detection support.
 */
export function SearchFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  
  const [location, setLocation] = useState(searchParams.get('location') || '');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [isDetecting, setIsDetecting] = useState(false);

  useEffect(() => {
    // Sync types with URL params
    const types = searchParams.get('types');
    if (types) {
      setSelectedTypes(types.split(','));
    }

    // Reactive listener for background location detection events
    const handleLocationDetected = (e: Event) => {
      const { name } = (e as CustomEvent).detail;
      // If we were waiting for detection or the field is empty, update it
      if (isDetecting || !location) {
        setLocation(name);
        setIsDetecting(false);
      }
    };

    window.addEventListener('location_detected', handleLocationDetected);
    return () => window.removeEventListener('location_detected', handleLocationDetected);
  }, [searchParams, isDetecting, location]);

  const handleSearch = useCallback(() => {
    const params = new URLSearchParams();
    if (location) params.set('location', location);
    if (selectedTypes.length > 0) params.set('types', selectedTypes.join(','));
    
    router.push(`/?${params.toString()}`);
  }, [location, selectedTypes, router]);

  const useMyLocation = () => {
    // First, check if we already have a reasonably fresh location in storage
    const detected = localStorage.getItem('detected_location');
    
    if (detected && !detected.includes('Detecting') && !detected.includes('Failed')) {
      setLocation(detected);
      toast({
        title: "Location detected",
        description: `Searching in ${detected}`,
      });
    } else {
      // If not, signal that we are waiting for the background detector
      setIsDetecting(true);
      toast({
        title: "Accessing GPS...",
        description: "Looking for your location in Andhra Pradesh.",
      });

      // Simple fallback if the background detector takes too long (10s)
      setTimeout(() => {
        setIsDetecting(prev => {
          if (prev) {
            toast({
              variant: "destructive",
              title: "Location Timeout",
              description: "Could not retrieve GPS data. Please enter address manually.",
            });
            return false;
          }
          return prev;
        });
      }, 10000);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  return (
    <div className="w-full rounded-xl bg-card p-4 shadow-2xl border border-border/50">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col items-center gap-3 md:flex-row">
          <div className="relative w-full md:flex-1">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-primary" />
            <Input
              type="text"
              placeholder="Gopalapuram, Andhra Pradesh or Pin Code"
              className="pl-10 pr-12 h-12 text-lg focus-visible:ring-primary"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              onKeyDown={handleKeyPress}
              disabled={isDetecting}
            />
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 -translate-y-1/2 h-10 w-10 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-full"
              onClick={useMyLocation}
              disabled={isDetecting}
              title="Use my current location"
            >
              {isDetecting ? <Loader className="h-5 w-5 animate-spin text-primary" /> : <LocateFixed className="h-5 w-5" />}
            </Button>
          </div>
          
          <div className="flex w-full gap-2 md:w-auto">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-12 w-full md:w-auto px-6 border-2">
                  <SlidersHorizontal className="mr-2 h-4 w-4" />
                  Filters
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-72 p-4" align="end">
                <DropdownMenuLabel className="px-0 flex items-center justify-between">
                  Price Range
                  <span className="text-xs font-normal text-muted-foreground">Up to 2 Cr</span>
                </DropdownMenuLabel>
                <div className="flex items-center gap-3 py-6">
                  <IndianRupee className="h-4 w-4 text-primary" />
                  <Slider defaultValue={[5000000]} max={20000000} step={500000} className="flex-1" />
                </div>

                <DropdownMenuSeparator className="my-4" />

                <DropdownMenuLabel className="px-0 mb-2">Property Type</DropdownMenuLabel>
                <div className="grid grid-cols-1 gap-1">
                   {propertyTypes.map((type) => (
                    <DropdownMenuCheckboxItem
                      key={type}
                      checked={selectedTypes.includes(type)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setSelectedTypes([...selectedTypes, type]);
                        } else {
                          setSelectedTypes(selectedTypes.filter((t) => t !== type));
                        }
                      }}
                      className="capitalize py-2"
                    >
                       <Building2 className="mr-2 h-4 w-4 text-muted-foreground" />
                      {type}
                    </DropdownMenuCheckboxItem>
                  ))}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
            
            <Button 
              onClick={handleSearch}
              className="h-12 w-full md:w-auto px-8 bg-primary hover:bg-primary/90 text-white font-bold text-lg shadow-lg"
              disabled={isDetecting}
            >
              <Search className="mr-2 h-5 w-5" />
              Search
            </Button>
          </div>
        </div>
        
        {location && !isDetecting && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground ml-1">
            <span className="inline-block w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            Searching in <span className="font-semibold text-foreground">{location}</span>
          </div>
        )}
      </div>
    </div>
  );
}
