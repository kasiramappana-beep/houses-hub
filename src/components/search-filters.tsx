
'use client';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, SlidersHorizontal, MapPin, IndianRupee, Building2 } from 'lucide-react';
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
 * Synchronized with the Global Header location detection.
 */
export function SearchFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  
  const [location, setLocation] = useState('');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const loc = searchParams.get('location');
    const types = searchParams.get('types');
    if (loc) setLocation(loc);
    if (types) setSelectedTypes(types.split(','));

    // Listen for location detection events from the Global Header
    const handleLocationDetected = (e: Event) => {
      const { name } = (e as CustomEvent).detail;
      // Automatically sync the search bar location with the detected GPS location
      setLocation(name);
    };

    window.addEventListener('location_detected', handleLocationDetected);
    return () => window.removeEventListener('location_detected', handleLocationDetected);
  }, [searchParams]);

  const handleSearch = useCallback(() => {
    const params = new URLSearchParams();
    if (location) params.set('location', location);
    if (selectedTypes.length > 0) params.set('types', selectedTypes.join(','));
    
    router.push(`/?${params.toString()}`);
  }, [location, selectedTypes, router]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
  };

  if (!mounted) return null;

  return (
    <div className="w-full rounded-xl bg-card p-4 shadow-2xl border border-border/50">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col items-center gap-3 md:flex-row">
          <div className="relative w-full md:flex-1">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-primary" />
            <Input
              type="text"
              placeholder="Town, City or Pin Code"
              className="pl-10 h-12 text-lg focus-visible:ring-primary"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              onKeyDown={handleKeyPress}
            />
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
            >
              <Search className="mr-2 h-5 w-5" />
              Search
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
