'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import { CommuteCalculator } from '@/components/commute-calculator';
import { MapPin, BedDouble, Bath, Car, Scaling, Building, MessageSquare, CheckCircle, Wifi, Rows, IndianRupee, Image as ImageIcon, ChevronRight, Loader } from 'lucide-react';
import type { Amenity, Property, User } from '@/lib/types';
import { useState } from 'react';

const amenityIcons: Record<Amenity, React.ReactNode> = {
    pool: <CheckCircle size={20} />,
    gym: <CheckCircle size={20} />,
    parking: <Car size={20} />,
    wifi: <Wifi size={20} />,
    'pet-friendly': <CheckCircle size={20} />,
    balcony: <Rows size={20} />,
    garden: <CheckCircle size={20} />,
};

export default function PropertyDetailPage() {
  const params = useParams();
  const propertyId = params.id as string;
  const firestore = useFirestore();

  // We try to find the property in both collections
  const rentalRef = useMemoFirebase(() => firestore ? doc(firestore, 'rental_properties', propertyId) : null, [firestore, propertyId]);
  const saleRef = useMemoFirebase(() => firestore ? doc(firestore, 'sale_properties', propertyId) : null, [firestore, propertyId]);

  const { data: rentalData, isLoading: isRentalLoading } = useDoc<Property>(rentalRef);
  const { data: saleData, isLoading: isSaleLoading } = useDoc<Property>(saleRef);

  const property = rentalData || saleData;
  const isLoading = isRentalLoading || isSaleLoading;

  const ownerRef = useMemoFirebase(() => (firestore && property?.ownerId) ? doc(firestore, 'users', property.ownerId) : null, [firestore, property?.ownerId]);
  const { data: owner, isLoading: isOwnerLoading } = useDoc<User>(ownerRef);

  if (isLoading && !property) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!property && !isLoading) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] flex-col items-center justify-center text-center">
        <h2 className="text-2xl font-bold">Property not found</h2>
        <Button asChild className="mt-4">
          <Link href="/">Back to Home</Link>
        </Button>
      </div>
    );
  }

  const propertyImages = property?.imageIds?.map(id => {
    // Check if it's a placeholder ID or a real URL
    const placeholder = PlaceHolderImages.find(p => p.id === id);
    if (placeholder) return placeholder;
    // Handle base64 or external URLs stored in imageIds
    return { id, description: 'Property Image', imageUrl: id, imageHint: 'property' };
  }) || [];
  
  const formatPrice = (price: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(price);

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <div className="mb-4">
        <h1 className="font-headline text-4xl font-bold">{property?.title}</h1>
        <p className="mt-2 flex items-center gap-2 text-lg text-muted-foreground">
          <MapPin size={18} /> {property?.location}
        </p>
      </div>

      {propertyImages.length > 0 && (
        <Carousel className="w-full rounded-lg overflow-hidden shadow-lg mb-8">
          <CarouselContent>
            {propertyImages.map((img, index) => (
              <CarouselItem key={index}>
                <div className="relative h-96">
                  <Image src={img.imageUrl} alt={img.description} data-ai-hint={img.imageHint} fill className="object-cover" />
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious className="left-4" />
          <CarouselNext className="right-4" />
        </Carousel>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card className="mb-8">
            <CardHeader>
              <div className="flex justify-between items-center">
                 <CardTitle className="font-headline text-2xl">Property Details</CardTitle>
                 <Badge variant="secondary" className="capitalize">{property?.listingType}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center mb-6">
                {property?.listingType === 'sale' && (
                  <>
                    <div className="flex flex-col items-center gap-1"><Scaling className="text-primary" /><span>{(property as any).builtUpArea} sqft</span></div>
                    <div className="flex flex-col items-center gap-1"><Building className="text-primary" /><span>{(property as any).propertyType}</span></div>
                  </>
                )}
                {property?.listingType === 'rental' && (
                  <>
                    <div className="flex flex-col items-center gap-1"><BedDouble className="text-primary" /><span>{(property as any).bhkType}</span></div>
                    <div className="flex flex-col items-center gap-1"><Bath className="text-primary" /><span>Bathrooms</span></div>
                  </>
                )}
                <div className="flex flex-col items-center gap-1"><Car className="text-primary" /><span>{property?.amenities.includes('parking') ? 'Parking' : 'No Parking'}</span></div>
                 <div className="flex flex-col items-center gap-1"><IndianRupee className="text-primary" />
                    <span>{property?.listingType === 'sale' ? formatPrice((property as any).salePrice) : `${formatPrice((property as any).monthlyRent)}/mo`}</span>
                 </div>
              </div>
              <Separator />
              <div className="mt-6">
                <h3 className="font-headline font-semibold text-lg mb-2">Description</h3>
                <p className="text-muted-foreground whitespace-pre-wrap">{property?.description}</p>
              </div>
              <div className="mt-6">
                 <h3 className="font-headline font-semibold text-lg mb-4">Amenities</h3>
                 <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                   {property?.amenities.map(amenity => (
                     <div key={amenity} className="flex items-center gap-3">
                       {amenityIcons[amenity]}
                       <span className="capitalize">{amenity.replace('-', ' ')}</span>
                     </div>
                   ))}
                 </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-headline text-2xl">
                <ImageIcon className="h-6 w-6 text-primary" />
                Property Gallery
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {propertyImages.slice(1).map((img, index) => (
                  <div key={index} className="group relative h-64 overflow-hidden rounded-lg">
                    <Image
                      src={img.imageUrl}
                      alt={img.description}
                      data-ai-hint={img.imageHint}
                      fill
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
        
        <div className="space-y-8">
          <Card className="bg-accent text-accent-foreground">
            <CardHeader>
              <CardTitle className="font-headline">
                {property?.listingType === 'sale' ? 'Asking Price' : 'Monthly Rent'}
              </CardTitle>
            </CardHeader>
            <CardContent>
                <p className="text-4xl font-bold">
                    {property?.listingType === 'sale' ? formatPrice((property as any).salePrice) : `${formatPrice((property as any).monthlyRent)}/mo`}
                </p>
                {property?.listingType === 'rental' && <p className="text-sm">Deposit: {formatPrice((property as any).deposit)}</p>}
            </CardContent>
          </Card>

          {isOwnerLoading ? (
            <Card className="flex items-center justify-center p-6"><Loader className="animate-spin" /></Card>
          ) : owner && (
            <Card className="overflow-hidden">
              <CardHeader className="bg-muted/50">
                <CardTitle className="font-headline flex items-center justify-between">
                  Owner Details
                  <Link href={`/profile/${owner.userId || property.ownerId}`} className="text-xs text-primary flex items-center hover:underline">
                    View Profile <ChevronRight size={14} />
                  </Link>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6 space-y-4">
                <Link href={`/profile/${owner.userId || property.ownerId}`} className="flex items-center gap-4 group">
                  <Avatar className="h-12 w-12 transition-transform group-hover:scale-105">
                    <AvatarFallback>{owner.name.charAt(0)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-bold group-hover:text-primary transition-colors">{owner.name}</p>
                    <p className="text-sm text-muted-foreground">Professional Host</p>
                  </div>
                </Link>
                <Button className="w-full"><MessageSquare className="mr-2 h-4 w-4" /> Chat with {owner.name.split(' ')[0]}</Button>
              </CardContent>
            </Card>
          )}

          {property?.geoPoint && <CommuteCalculator propertyGeoPoint={property.geoPoint} />}
        </div>
      </div>
    </div>
  );
}
