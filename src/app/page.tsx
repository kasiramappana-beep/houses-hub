import { properties } from '@/lib/data';
import { PropertyCard } from '@/components/property-card';
import { SearchFilters } from '@/components/search-filters';
import { Button } from '@/components/ui/button';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import Image from 'next/image';
import Link from 'next/link';

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const locationFilter = typeof params.location === 'string' ? params.location.toLowerCase() : '';
  const typesFilter = typeof params.types === 'string' ? params.types.split(',') : [];

  const filteredProperties = properties.filter((property) => {
    const matchesLocation = !locationFilter || property.location.toLowerCase().includes(locationFilter);
    const matchesType = typesFilter.length === 0 || 
      (property.listingType === 'sale' && typesFilter.includes((property as any).propertyType)) ||
      (property.listingType === 'rental' && typesFilter.includes('flat')); // Generic fallback for rental type matching

    return matchesLocation && matchesType;
  });

  const displayProperties = locationFilter || typesFilter.length > 0 
    ? filteredProperties 
    : properties.slice(0, 6);

  const heroImage = PlaceHolderImages.find(p => p.id === 'hero');

  return (
    <div className="flex flex-col">
      <section className="relative h-[50vh] w-full text-white">
        {heroImage && (
          <Image
            src={heroImage.imageUrl}
            alt={heroImage.description}
            data-ai-hint={heroImage.imageHint}
            fill
            className="object-cover"
            priority
          />
        )}
        <div className="absolute inset-0 bg-black/50" />
        <div className="relative z-10 flex h-full flex-col items-center justify-center space-y-6 text-center">
          <h1 className="font-headline text-4xl font-bold md:text-6xl">
            Find Your Next Home
          </h1>
          <p className="max-w-2xl text-lg md:text-xl text-gray-200">
            The best place to find your dream home, whether you're looking to rent or buy.
          </p>
          <div className="w-full max-w-4xl px-4">
            <SearchFilters />
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-12 md:py-16">
        <div className="mb-8 flex items-center justify-between">
          <h2 className="font-headline text-3xl font-bold">
            {locationFilter || typesFilter.length > 0 ? `Search Results (${displayProperties.length})` : 'Featured Properties'}
          </h2>
          {!locationFilter && typesFilter.length === 0 && (
            <Button variant="link" asChild>
              <Link href="/rent">View All Rentals</Link>
            </Button>
          )}
        </div>
        
        {displayProperties.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {displayProperties.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed py-24 text-center text-muted-foreground">
            <p className="text-xl font-semibold">No properties found matching your criteria.</p>
            <p>Try searching for a different location or pin code (e.g., 10001, 33101, or 78701).</p>
            <Button variant="outline" className="mt-4" asChild>
              <Link href="/">Clear Filters</Link>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
