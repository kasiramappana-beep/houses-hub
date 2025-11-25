
'use client';

import { rentCategories } from '@/lib/data';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useUser } from '@/firebase';
import { Loader, PlusCircle } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';

export default function RentPage() {
  const { isUserLoading } = useUser();

  if (isUserLoading) {
    return (
      <div className="flex h-[calc(100vh-theme(spacing.14))] items-center justify-center">
        <Loader className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(price);
  };

  return (
    <div className="container mx-auto px-4 py-12 md:py-16">
      <div className="mb-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-headline text-4xl font-bold">For Rent</h1>
          <p className="mt-2 text-lg text-muted-foreground">
            Browse through our available rental categories.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/properties/new">
            <PlusCircle className="mr-2 h-5 w-5" />
            List a New Property
          </Link>
        </Button>
      </div>
      {rentCategories.length > 0 ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rentCategories.map((category) => {
            const categoryImage = PlaceHolderImages.find(p => p.id === category.imageId);
            return (
                <Card key={category.id} className="flex h-full transform flex-col overflow-hidden shadow-md transition-transform duration-300 hover:-translate-y-1 hover:shadow-xl">
                    <CardHeader className="relative h-56 p-0">
                        {categoryImage && (
                            <Image
                                src={categoryImage.imageUrl}
                                alt={category.title}
                                data-ai-hint={categoryImage.imageHint}
                                fill
                                className="object-cover"
                            />
                        )}
                    </CardHeader>
                    <CardContent className="flex flex-grow flex-col justify-between p-4">
                        <div>
                            <h3 className="font-headline text-lg font-bold truncate">
                                {category.title}
                            </h3>
                            <p className="font-semibold text-primary">{formatPrice(category.price)}/mo</p>
                        </div>
                        <Button asChild size="sm" className="mt-4 w-full">
                            <Link href="#">View</Link>
                        </Button>
                    </CardContent>
                </Card>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/50 bg-muted/20 py-24 text-center">
          <h3 className="font-headline text-2xl font-bold">No Categories Available</h3>
          <p className="mt-2 text-muted-foreground">
            There are currently no rental categories to display.
          </p>
        </div>
      )}
    </div>
  );
}
