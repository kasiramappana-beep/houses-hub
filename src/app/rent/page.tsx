
'use client';

import { rentCategories } from '@/lib/data';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import Image from 'next/image';
import Link from 'next/link';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useUser } from '@/firebase';
import { Loader } from 'lucide-react';

export default function RentPage() {
  const { isUserLoading } = useUser();

  if (isUserLoading) {
    return <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
    </div>;
  }
  
  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(price);
  };

  return (
    <div className="container mx-auto px-4 py-12 md:py-16">
      <div className="mb-8">
        <h1 className="font-headline text-4xl font-bold">For Rent</h1>
        <p className="mt-2 text-lg text-muted-foreground">
          Browse through our available rental categories.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {rentCategories.map((category) => {
          const categoryImage = PlaceHolderImages.find(p => p.id === category.imageId);

          return (
            <Card key={category.id} className="flex h-full transform flex-col overflow-hidden shadow-md transition-transform duration-300 hover:-translate-y-1 hover:shadow-xl">
              <CardHeader className="relative h-56 p-0">
                {categoryImage && (
                  <Image
                    src={categoryImage.imageUrl}
                    alt={categoryImage.description}
                    data-ai-hint={categoryImage.imageHint}
                    fill
                    className="object-cover"
                  />
                )}
              </CardHeader>
              <CardContent className="flex-grow p-4 flex flex-col justify-between">
                <div>
                  <h3 className="font-headline text-lg font-bold truncate">
                    {category.title}
                  </h3>
                  <p className="font-bold font-headline text-xl mt-2">
                    {formatPrice(category.price)}/mo
                  </p>
                </div>
                <Button asChild size="sm" className="mt-4">
                  <Link href={`/properties?type=rent&category=${category.id}`}>View Listings</Link>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
