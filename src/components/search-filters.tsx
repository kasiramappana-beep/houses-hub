
'use client';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Search, SlidersHorizontal, MapPin, IndianRupee, Building2 } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuCheckboxItem,
} from '@/components/ui/dropdown-menu';
import { Slider } from '@/components/ui/slider';
import { Label } from './ui/label';
import { propertyTypes } from '@/lib/data-options';
import React from 'react';

export function SearchFilters() {
  const [selectedTypes, setSelectedTypes] = React.useState<string[]>([]);

  return (
    <div className="w-full rounded-lg bg-background p-3 shadow-lg">
      <div className="flex flex-col gap-4">
        <Tabs defaultValue="buy" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="buy">Buy</TabsTrigger>
            <TabsTrigger value="rent">Rent</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-col items-center gap-2 md:flex-row">
          <div className="relative w-full md:flex-1">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Enter location, city, or zip code"
              className="pl-10"
            />
          </div>
          <div className="flex w-full gap-2 md:w-auto">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full flex-1 md:w-auto">
                  <SlidersHorizontal className="mr-2 h-4 w-4" />
                  More Filters
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-64 p-4" align="end">
                <DropdownMenuLabel className="px-0">Price Range</DropdownMenuLabel>
                <div className="flex items-center gap-2">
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
            <Button className="w-full md:w-auto bg-accent hover:bg-accent/90 text-accent-foreground">
              <Search className="mr-2 h-4 w-4" />
              Search
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
