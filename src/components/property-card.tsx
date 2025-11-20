import Image from 'next/image';
import Link from 'next/link';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Property } from '@/lib/types';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { MapPin, BedDouble, Bath, Car, Scaling } from 'lucide-react';

type PropertyCardProps = {
  property: Property;
};

export function PropertyCard({ property }: PropertyCardProps) {
  const mainImage = PlaceHolderImages.find(p => p.id === property.imageIds[0]);

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(price);
  };

  return (
    <Card className="flex h-full transform flex-col overflow-hidden shadow-md transition-transform duration-300 hover:-translate-y-1 hover:shadow-xl">
      <CardHeader className="relative h-56 p-0">
        {mainImage && (
          <Image
            src={mainImage.imageUrl}
            alt={property.title}
            data-ai-hint={mainImage.imageHint}
            fill
            className="object-cover"
          />
        )}
        <div className="absolute top-2 right-2">
          <Badge variant={property.listingType === 'sale' ? 'default' : 'secondary'} className="bg-accent text-accent-foreground capitalize">
            For {property.listingType}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-grow p-4">
        <h3 className="font-headline text-lg font-bold truncate">
          <Link href={`/properties/${property.id}`} className="hover:underline">
            {property.title}
          </Link>
        </h3>
        <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
          <MapPin size={14} />
          {property.location}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
          {property.listingType === 'rental' && (
            <>
              <div className="flex items-center gap-2">
                <BedDouble size={16} className="text-muted-foreground" />
                <span>{property.bhkType}</span>
              </div>
              <div className="flex items-center gap-2">
                <Car size={16} className="text-muted-foreground" />
                <span>{property.amenities.includes('parking') ? 'Parking' : 'No Parking'}</span>
              </div>
            </>
          )}
          {property.listingType === 'sale' && (
             <>
              <div className="flex items-center gap-2">
                <Scaling size={16} className="text-muted-foreground" />
                <span>{property.builtUpArea} sqft</span>
              </div>
              <div className="flex items-center gap-2">
                <Car size={16} className="text-muted-foreground" />
                <span>{property.amenities.includes('parking') ? 'Parking' : 'No Parking'}</span>
              </div>
            </>
          )}
        </div>
      </CardContent>
      <CardFooter className="flex items-center justify-between p-4 pt-0">
        <div className="font-bold font-headline text-xl">
          {property.listingType === 'rental'
            ? `${formatPrice(property.monthlyRent)}/mo`
            : formatPrice(property.salePrice)}
        </div>
        <Button asChild size="sm">
          <Link href={`/properties/${property.id}`}>View Details</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
