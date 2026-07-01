'use client';

/**
 * @fileOverview PROPERTY CARD COMPONENT
 * Renders the visual card for both Sale and Rental listings.
 * 
 * FEATURES:
 * - HIGHLY CURVED DESIGN: Uses 'rounded-[2.5rem]' for a premium modern aesthetic.
 * - CONTEXTUAL DATA: Displays built-up area for sales and BHK type for rentals.
 * - MAP LINK: Integrates a quick link to Google Maps for location verification.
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
import { MapPin, BedDouble, Car, Scaling } from 'lucide-react';

type PropertyCardProps = {
  property: Property;
};

export function PropertyCard({ property }: PropertyCardProps) {
  const firestore = useFirestore();
  
  // Resolve image source
  const mainImageId = property.imageIds?.[0];
  const placeholder = PlaceHolderImages.find(p => p.id === mainImageId);
  const imageUrl = placeholder ? placeholder.imageUrl : (mainImageId || '');
  const imageHint = placeholder ? placeholder.imageHint : 'property';

  // Get owner data for trust signaling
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
    <Card className="flex h-full transform flex-col overflow-hidden shadow-md transition-transform duration-300 hover:-translate-y-1 hover:shadow-xl rounded-[2.5rem] border-muted/50 bg-card">
      {/* Header with Listing Type Badge */}
      <CardHeader className="relative h-56 p-0 overflow-hidden">
        {imageUrl && (
          <Image
            src={imageUrl}
            alt={property.title}
            data-ai-hint={imageHint}
            fill
            className="object-cover"
          />
        )}
        <div className="absolute top-4 right-4">
          <Badge variant={property.listingType === 'sale' ? 'default' : 'secondary'} className="bg-accent text-accent-foreground capitalize px-3 py-1 rounded-full text-xs font-bold">
            For {property.listingType}
          </Badge>
        </div>
      </CardHeader>

      {/* Main Content Area */}
      <CardContent className="flex-grow p-6">
        <h3 className="font-headline text-xl font-bold truncate">
          <Link href={`/properties/${property.id}`} className="hover:underline">
            {property.title}
          </Link>
        </h3>
        <p className="text-sm text-muted-foreground mt-2 line-clamp-2 h-[2.5em]">{property.description}</p>
        
        {/* Quick Map Access */}
        <a href={googleMapsUrl} target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary hover:underline">
          <MapPin size={16} className="text-primary" />
          {property.location}
        </a>

        {/* Feature Icons Section */}
        <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
          {property.listingType === 'rental' && (
            <>
              <div className="flex items-center gap-2 bg-muted/30 p-2 rounded-2xl">
                <BedDouble size={18} className="text-primary" />
                <span className="font-medium">{(property as any).bhkType}</span>
              </div>
              <div className="flex items-center gap-2 bg-muted/30 p-2 rounded-2xl">
                <Car size={18} className="text-primary" />
                <span className="font-medium">{property.amenities.includes('parking') ? 'Parking' : 'No Parking'}</span>
              </div>
            </>
          )}
          {property.listingType === 'sale' && (
             <>
              <div className="flex items-center gap-2 bg-muted/30 p-2 rounded-2xl">
                <Scaling size={18} className="text-primary" />
                <span className="font-medium">{(property as any).builtUpArea} sqft</span>
              </div>
              <div className="flex items-center gap-2 bg-muted/30 p-2 rounded-2xl">
                <Car size={18} className="text-primary" />
                <span className="font-medium">{property.amenities.includes('parking') ? 'Parking' : 'No Parking'}</span>
              </div>
            </>
          )}
        </div>
      </CardContent>

      {/* Footer with Price and Call to Action */}
      <CardFooter className="flex items-center justify-between p-6 pt-0">
        <div className="font-bold font-headline text-2xl text-primary">
          {property.listingType === 'rental'
            ? `${formatPrice((property as any).monthlyRent)}/mo`
            : formatPrice((property as any).salePrice)}
        </div>
        <Button asChild className="rounded-full px-6 bg-accent hover:bg-accent/90 text-accent-foreground font-bold">
          <Link href={`/properties/${property.id}`}>View</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
