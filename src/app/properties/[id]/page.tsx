
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { properties, users } from '@/lib/data';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import { CommuteCalculator } from '@/components/commute-calculator';
import { MapPin, BedDouble, Bath, Car, Scaling, Building, MessageSquare, Phone, CheckCircle, Wifi, Dumbbell, Rows, IndianRupee, Image as ImageIcon, ChevronRight } from 'lucide-react';
import type { Amenity } from '@/lib/types';

const amenityIcons: Record<Amenity, React.ReactNode> = {
    pool: <Dumbbell size={20} />,
    gym: <Dumbbell size={20} />,
    parking: <Car size={20} />,
    wifi: <Wifi size={20} />,
    'pet-friendly': <CheckCircle size={20} />,
    balcony: <Rows size={20} />,
    garden: <CheckCircle size={20} />,
};

export default async function PropertyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const property = properties.find((p) => p.id === id);

  if (!property) {
    notFound();
  }

  const owner = users.find((u) => u.userId === property.ownerId);
  const ownerAvatar = owner ? PlaceHolderImages.find(p => p.id === owner.avatarId) : null;
  const propertyImages = property.imageIds.map(id => PlaceHolderImages.find(p => p.id === id)).filter(Boolean);
  
  const formatPrice = (price: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(price);

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8">
      <div className="mb-4">
        <h1 className="font-headline text-4xl font-bold">{property.title}</h1>
        <p className="mt-2 flex items-center gap-2 text-lg text-muted-foreground">
          <MapPin size={18} /> {property.location}
        </p>
      </div>

      <Carousel className="w-full rounded-lg overflow-hidden shadow-lg mb-8">
        <CarouselContent>
          {propertyImages.map((img, index) => img && (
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

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card className="mb-8">
            <CardHeader>
              <div className="flex justify-between items-center">
                 <CardTitle className="font-headline text-2xl">Property Details</CardTitle>
                 <Badge variant="secondary" className="capitalize">{property.listingType}</Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center mb-6">
                {property.listingType === 'sale' && (
                  <>
                    <div className="flex flex-col items-center gap-1"><Scaling className="text-primary" /><span>{property.builtUpArea} sqft</span></div>
                    <div className="flex flex-col items-center gap-1"><Building className="text-primary" /><span>{property.propertyType}</span></div>
                  </>
                )}
                {property.listingType === 'rental' && (
                  <>
                    <div className="flex flex-col items-center gap-1"><BedDouble className="text-primary" /><span>{property.bhkType}</span></div>
                    <div className="flex flex-col items-center gap-1"><Bath className="text-primary" /><span>2 Baths</span></div>
                  </>
                )}
                <div className="flex flex-col items-center gap-1"><Car className="text-primary" /><span>{property.amenities.includes('parking') ? 'Parking' : 'No Parking'}</span></div>
                 <div className="flex flex-col items-center gap-1"><IndianRupee className="text-primary" />
                    <span>{property.listingType === 'sale' ? formatPrice(property.salePrice) : `${formatPrice(property.monthlyRent)}/mo`}</span>
                 </div>
              </div>
              <Separator />
              <div className="mt-6">
                <h3 className="font-headline font-semibold text-lg mb-2">Description</h3>
                <p className="text-muted-foreground">{property.description}</p>
              </div>
              <div className="mt-6">
                 <h3 className="font-headline font-semibold text-lg mb-4">Amenities</h3>
                 <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                   {property.amenities.map(amenity => (
                     <div key={amenity} className="flex items-center gap-3">
                       {amenityIcons[amenity]}
                       <span className="capitalize">{amenity.replace('-', ' ')}</span>
                     </div>
                   ))}
                 </div>
              </div>
            </CardContent>
          </Card>

          {/* New Gallery Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 font-headline text-2xl">
                <ImageIcon className="h-6 w-6 text-primary" />
                Property Gallery
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {propertyImages.slice(1).map((img, index) => img && (
                  <div key={index} className="group relative h-64 overflow-hidden rounded-lg">
                    <Image
                      src={img.imageUrl}
                      alt={img.description}
                      data-ai-hint={img.imageHint}
                      fill
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-4 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                      <p className="text-sm text-white font-medium">{img.description}</p>
                    </div>
                  </div>
                ))}
              </div>
              {propertyImages.length <= 1 && (
                <p className="text-center text-muted-foreground py-8 italic">No additional photos available for this property.</p>
              )}
            </CardContent>
          </Card>
        </div>
        
        <div className="space-y-8">
          <Card className="bg-accent text-accent-foreground">
            <CardHeader>
              <CardTitle className="font-headline">
                {property.listingType === 'sale' ? 'Asking Price' : 'Monthly Rent'}
              </CardTitle>
            </CardHeader>
            <CardContent>
                <p className="text-4xl font-bold">
                    {property.listingType === 'sale' ? formatPrice(property.salePrice) : `${formatPrice(property.monthlyRent)}/mo`}
                </p>
                {property.listingType === 'rental' && <p className="text-sm">Deposit: {formatPrice(property.deposit)}</p>}
            </CardContent>
          </Card>

          {owner && (
            <Card className="overflow-hidden">
              <CardHeader className="bg-muted/50">
                <CardTitle className="font-headline flex items-center justify-between">
                  Owner Details
                  <Link href={`/profile/${owner.userId}`} className="text-xs text-primary flex items-center hover:underline">
                    View Profile <ChevronRight size={14} />
                  </Link>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6 space-y-4">
                <Link href={`/profile/${owner.userId}`} className="flex items-center gap-4 group">
                  <Avatar className="h-16 w-16 transition-transform group-hover:scale-105">
                    {ownerAvatar && <AvatarImage src={ownerAvatar.imageUrl} alt={owner.name} />}
                    <AvatarFallback>{owner.name.charAt(0)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-bold group-hover:text-primary transition-colors">{owner.name}</p>
                    <p className="text-sm text-muted-foreground">Professional Host</p>
                  </div>
                </Link>
                <Button className="w-full"><MessageSquare className="mr-2 h-4 w-4" /> Chat with {owner.name.split(' ')[0]}</Button>
                <Button variant="outline" className="w-full"><Phone className="mr-2 h-4 w-4" /> Show Phone Number</Button>
              </CardContent>
            </Card>
          )}

          <CommuteCalculator propertyGeoPoint={property.geoPoint} />
        </div>
      </div>
    </div>
  );
}
