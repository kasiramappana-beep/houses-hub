
'use client';

import { properties, users } from '@/lib/data';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import Image from 'next/image';
import Link from 'next/link';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { MapPin } from 'lucide-react';
import { useUser } from '@/firebase';
import { Loader } from 'lucide-react';

export default function RentPage() {
  const { isUserLoading } = useUser();
  const rentalProperties = properties.filter(p => p.listingType === 'rental');

  if (isUserLoading) {
    return <Loader className="h-8 w-8 animate-spin text-primary" />;
  }
  
  return (
    <div className="container mx-auto px-4 py-12 md:py-16">
      <div className="mb-8">
        <h1 className="font-headline text-4xl font-bold">For Rent</h1>
        <p className="mt-2 text-lg text-muted-foreground">
          Browse through our available rental properties.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
        {rentalProperties.map((property) => {
          const owner = users.find(u => u.userId === property.ownerId);
          const ownerImage = owner ? PlaceHolderImages.find(p => p.id === owner.avatarId) : null;
          const propertyImage = PlaceHolderImages.find(p => p.id === property.imageIds[0]);

          const formatPrice = (price: number) => {
            return new Intl.NumberFormat('en-US', {
              style: 'currency',
              currency: 'USD',
              maximumFractionDigits: 0,
            }).format(price);
          };

          return (
            <Card key={property.id} className="flex h-full transform flex-col overflow-hidden shadow-md transition-transform duration-300 hover:-translate-y-1 hover:shadow-xl">
              <CardHeader className="relative h-56 p-0">
                {propertyImage && (
                  <Image
                    src={propertyImage.imageUrl}
                    alt={propertyImage.description}
                    data-ai-hint={propertyImage.imageHint}
                    fill
                    className="object-cover"
                  />
                )}
                {owner && ownerImage && (
                   <div className="absolute top-2 left-2">
                     <Avatar className="h-12 w-12 border-2 border-white">
                       <AvatarImage src={ownerImage.imageUrl} alt={owner.name} />
                       <AvatarFallback>{owner.name.charAt(0)}</AvatarFallback>
                     </Avatar>
                   </div>
                )}
              </CardHeader>
              <CardContent className="flex-grow p-4 flex flex-col justify-between">
                <div>
                  <h3 className="font-headline text-lg font-bold truncate">
                    <Link href={`/properties/${property.id}`} className="hover:underline">
                        {property.title}
                    </Link>
                  </h3>
                  <p className="font-bold font-headline text-xl mt-2">
                    {formatPrice(property.monthlyRent)}/mo
                  </p>
                  <p className="text-sm text-muted-foreground mt-2 h-10 overflow-hidden">
                    {property.description}
                  </p>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${property.geoPoint.latitude},${property.geoPoint.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 text-sm text-primary hover:underline flex items-center gap-1"
                  >
                    <MapPin size={14} />
                    {property.location}
                  </a>
                </div>
                <Button asChild size="sm" className="mt-4">
                  <Link href={`/properties/${property.id}`}>View Details</Link>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
