
import { rentCategories } from '@/lib/data';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import Image from 'next/image';
import Link from 'next/link';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export default function RentPage() {
  return (
    <div className="container mx-auto px-4 py-12 md:py-16">
      <div className="mb-8">
        <h1 className="font-headline text-4xl font-bold">For Rent</h1>
        <p className="mt-2 text-lg text-muted-foreground">
          Browse through different types of rental properties.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {rentCategories.map((category) => {
          const image = PlaceHolderImages.find(p => p.id === category.imageId);
          const formatPrice = (price: number) => {
            return new Intl.NumberFormat('en-US', {
              style: 'currency',
              currency: 'USD',
              maximumFractionDigits: 0,
            }).format(price);
          };

          return (
            <Card key={category.id} className="flex h-full transform flex-col overflow-hidden shadow-md transition-transform duration-300 hover:-translate-y-1 hover:shadow-xl">
              <CardHeader className="relative h-56 p-0">
                {image && (
                  <Image
                    src={image.imageUrl}
                    alt={image.description}
                    data-ai-hint={image.imageHint}
                    fill
                    className="object-cover"
                  />
                )}
                <div className="absolute top-2 right-2">
                  <Badge variant='secondary' className="bg-accent text-accent-foreground capitalize">
                    For Rent
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex-grow p-4 flex flex-col justify-between">
                <div>
                    <h3 className="font-headline text-lg font-bold truncate">
                    <Link href={`/properties?type=${category.title}`} className="hover:underline">
                        {category.title}
                    </Link>
                    </h3>
                    <p className="font-bold font-headline text-xl mt-2">
                        {formatPrice(category.price)}/mo
                    </p>
                </div>
                <Button asChild size="sm" className="mt-4">
                  <Link href={`/properties?type=${category.title}`}>View Listings</Link>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
