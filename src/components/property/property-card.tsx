'use client';

/**
 * @fileOverview PROPERTY CARD COMPONENT
 * Renders the visual representation for Sale and Rental listings.
 * 
 * DESIGN SPECIFICATIONS:
 * - HIGHLY CURVED: Uses 'rounded-[2.5rem]' for a premium, mobile-first aesthetic.
 * - CONTEXTUAL DATA: Shows BHK for rentals and SQFT for sales.
 * - INTERACTIVE MAP: Includes a direct link to the verified property location.
 */

import Image from 'next/image';
import Link from 'next/link';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Property, User } from '@/lib/types';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { MapPin, BedDouble, Car, Scaling, ArrowUpRight } from 'lucide-react';

type PropertyCardProps = {
  property: Property;
};

export function PropertyCard({ property }: PropertyCardProps) {
  const firestore = useFirestore();
  
  // Resolve image data from placeholders or raw storage
  const mainImageId = property.imageIds?.[0];
  const placeholder = PlaceHolderImages.find(p => p.id === mainImageId);
  const imageUrl = placeholder ? placeholder.imageUrl : (mainImageId || '');
  const imageHint = placeholder ? placeholder.imageHint : 'property';

  // Retrieve owner data for trust signaling
  const ownerRef = useMemoFirebase(() => (firestore && property.ownerId) ? doc(firestore, 'users', property.ownerId) : null, [firestore, property.ownerId]);
  const { data: owner } = useDoc<User>(ownerRef);

  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${property.geoPoint.latitude},${property.geoPoint.longitude}`;

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(price);
  };

  return (
    <Card className="flex h-full transform flex-col overflow-hidden shadow-lg transition-all duration-500 hover:-translate-y-2 hover:shadow-2xl rounded-[2.5rem] border-muted/50 bg-card group">
      {/* VISUAL HEADER: IMAGE & BADGE */}
      <CardHeader className="relative h-60 p-0 overflow-hidden">
        {imageUrl && (
          <Image
            src={imageUrl}
            alt={property.title}
            data-ai-hint={imageHint}
            fill
            className="object-cover transition-transform duration-700 group-hover:scale-110"
          />
        )}
        <div className="absolute top-5 right-5 z-10">
          <Badge variant={property.listingType === 'sale' ? 'default' : 'secondary'} className="bg-accent text-accent-foreground capitalize px-4 py-1.5 rounded-full text-[10px] font-black tracking-widest shadow-lg">
            FOR {property.listingType}
          </Badge>
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
      </CardHeader>

      {/* CORE INFO SECTION */}
      <CardContent className="flex-grow p-7">
        <div className="space-y-1">
          <h3 className="font-headline text-xl font-bold truncate group-hover:text-primary transition-colors">
            <Link href={`/properties/${property.id}`}>
              {property.title}
            </Link>
          </h3>
          <p className="text-sm text-muted-foreground line-clamp-2 h-[2.5em] leading-relaxed">
            {property.description}
          </p>
        </div>
        
        {/* QUICK MAP ACCESS */}
        <a 
          href={googleMapsUrl} 
          target="_blank" 
          rel="noopener noreferrer" 
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-primary transition-colors uppercase tracking-tight"
        >
          <MapPin size={14} className="text-accent" />
          {property.location}
        </a>

        {/* PROPERTY SPECIFICATIONS: BHK vs SQFT */}
        <div className="mt-6 grid grid-cols-2 gap-3">
          {property.listingType === 'rental' && (
            <>
              <div className="flex items-center gap-2 bg-muted/40 p-3 rounded-2xl border border-border/50">
                <BedDouble size={18} className="text-primary" />
                <span className="text-xs font-bold uppercase">{(property as any).bhkType}</span>
              </div>
              <div className="flex items-center gap-2 bg-muted/40 p-3 rounded-2xl border border-border/50">
                <Car size={18} className="text-primary" />
                <span className="text-xs font-bold uppercase">{property.amenities.includes('parking') ? 'Parking' : 'None'}</span>
              </div>
            </>
          )}
          {property.listingType === 'sale' && (
             <>
              <div className="flex items-center gap-2 bg-muted/40 p-3 rounded-2xl border border-border/50">
                <Scaling size={18} className="text-primary" />
                <span className="text-xs font-bold uppercase">{(property as any).builtUpArea} SQFT</span>
              </div>
              <div className="flex items-center gap-2 bg-muted/40 p-3 rounded-2xl border border-border/50">
                <Car size={18} className="text-primary" />
                <span className="text-xs font-bold uppercase">{property.amenities.includes('parking') ? 'Parking' : 'None'}</span>
              </div>
            </>
          )}
        </div>
      </CardContent>

      {/* PRICING & CALL TO ACTION */}
      <CardFooter className="flex items-center justify-between p-7 pt-0">
        <div className="flex flex-col">
          <div className="font-bold font-headline text-2xl text-foreground tracking-tight">
            {property.listingType === 'rental'
              ? formatPrice((property as any).monthlyRent)
              : formatPrice((property as any).salePrice)}
          </div>
          {property.listingType === 'rental' && <span className="text-[10px] font-bold text-muted-foreground uppercase -mt-1">Per Month</span>}
        </div>
        <Button asChild className="rounded-full h-12 px-6 bg-primary hover:bg-primary/90 text-primary-foreground font-black uppercase text-xs tracking-widest shadow-md transition-all hover:scale-105">
          <Link href={`/properties/${property.id}`}>
            View <ArrowUpRight className="ml-1 h-4 w-4" />
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
