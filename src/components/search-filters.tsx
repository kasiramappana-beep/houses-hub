'use client';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, SlidersHorizontal, MapPin, IndianRupee, Building2, LocateFixed } from 'lucide-react';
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
import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

export function SearchFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [location, setLocation] = useState(searchParams.get('location') || '');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);

  useEffect(() => {
    const types = searchParams.get('types');
    if (types) {
      setSelectedTypes(types.split(','));
    }
  }, [searchParams]);

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (location) params.set('location', location);
    if (selectedTypes.length > 0) params.set('types', selectedTypes.join(','));
    
    router.push(`/?${params.toString()}`);
  };

  const useMyLocation = () => {
    const detected = localStorage.getItem('detected_location');
    if (detected) {
      setLocation(detected);
    } else {
      // If not in storage, it's likely still detecting. We can try to get it again but 
      // for this prototype, using the stored value is reliable enough.
      setLocation('Detecting location...');
      setTimeout(() => {
        const retry = localStorage.getItem('detected_location');
        if (retry) setLocation(retry);
      }, 2000);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  return (
    <div className="w-full rounded-lg bg-background p-3 shadow-lg">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col items-center gap-2 md:flex-row">
          <div className="relative w-full md:flex-1">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Location, city, or pin code (e.g. 400001)"
              className="pl-10 pr-10"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              onKeyDown={handleKeyPress}
            />
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 text-muted-foreground hover:text-primary"
              onClick={useMyLocation}
              title="Use my current location"
            >
              <LocateFixed className="h-4 w-4" />
            </Button>
          </div>
          <div className="flex w-full gap-2 md:w-auto">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full flex-1 md:w-auto">
                  <SlidersHorizontal className="mr-2 h-4 w-4" />
                  Filters
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-64 p-4" align="end">
                <DropdownMenuLabel className="px-0">Price Range</DropdownMenuLabel>
                <div className="flex items-center gap-2 py-4">
                  <IndianRupee className="h-4 w-4 text-muted-foreground" />
                  <Slider defaultValue={[2500000]} max={20000000} step={100000} />
                </div>

                <DropdownMenuSeparator />

                <DropdownMenuLabel className="px-0">Property Type</DropdownMenuLabel>
                <div className="flex flex-col space-y-2">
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
                      className="capitalize"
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
              className="w-full md:w-auto bg-accent hover:bg-accent/90 text-accent-foreground"
            >
              <Search className="mr-2 h-4 w-4" />
              Search
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
