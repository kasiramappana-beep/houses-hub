
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/logo';
import { Frown } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-[calc(100vh-theme(spacing.14))] flex-col items-center justify-center text-center">
        <div className="mb-4 flex flex-col items-center gap-4">
            <Frown className="h-24 w-24 text-destructive" />
            <h1 className="font-headline text-8xl font-bold text-destructive">404</h1>
        </div>
      <h2 className="mb-2 font-headline text-3xl font-bold">Page Not Found</h2>
      <p className="mb-6 max-w-md text-muted-foreground">
        Sorry, we couldn&apos;t find the page you&apos;re looking for. It might have been moved, deleted, or maybe you just mistyped the address.
      </p>
      <Button asChild>
        <Link href="/">Go Back to Homepage</Link>
      </Button>
    </div>
  );
}
