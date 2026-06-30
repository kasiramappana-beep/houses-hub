'use client';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { SlidersHorizontal, Search, IndianRupee, Building2 } from 'lucide-react';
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
  const [maxPrice, setMaxPrice] = useState(20000000); // Default 2 Cr
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const loc = searchParams.get('location');
    const types = searchParams.get('types');
    const price = searchParams.get('maxPrice');
    
    if (loc) setLocation(loc);
    if (types) setSelectedTypes(types.split(','));
    if (price) setMaxPrice(parseInt(price));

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
    if (maxPrice < 20000000) params.set('maxPrice', maxPrice.toString());
    
    router.push(`/?${params.toString()}`);
  }, [location, selectedTypes, maxPrice, router]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSearch();
  };

  const formatPrice = (value: number) => {
    if (value >= 10000000) return `${(value / 10000000).toFixed(1)} Cr`;
    if (value >= 100000) return `${(value / 100000).toFixed(0)} Lakh`;
    return value.toLocaleString('en-IN');
  };

  if (!mounted) return null;

  return (
    <div className="w-full rounded-xl bg-card p-4 shadow-2xl border border-border/50">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col items-center gap-3 md:flex-row">
          <div className="relative w-full md:flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-primary" />
            <Input
              type="text"
              placeholder="Town, City or Pin Code (Press Enter to search)"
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
              <DropdownMenuContent className="w-80 p-4" align="end">
                <div className="space-y-4">
                  <div>
                    <DropdownMenuLabel className="px-0 flex items-center justify-between">
                      <span>Budget</span>
                      <span className="text-primary font-bold">{formatPrice(maxPrice)}</span>
                    </DropdownMenuLabel>
                    <div className="flex items-center gap-3 pt-4 pb-2">
                      <IndianRupee className="h-4 w-4 text-muted-foreground" />
                      <Slider 
                        value={[maxPrice]} 
                        max={20000000} 
                        min={500000}
                        step={500000} 
                        className="flex-1" 
                        onValueChange={(val) => setMaxPrice(val[0])}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-muted-foreground uppercase font-bold">
                      <span>5L</span>
                      <span>2 Cr+</span>
                    </div>
                  </div>

                  <DropdownMenuSeparator />
                  
                  <div>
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
                  </div>

                  <Button className="w-full mt-2" onClick={handleSearch}>
                    Apply Filters
                  </Button>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </div>
  );
}
