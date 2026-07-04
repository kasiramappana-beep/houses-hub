'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { AlertCircle, RefreshCcw } from 'lucide-react';
import Link from 'next/link';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to an error reporting service if needed
    console.error('App Runtime Error:', error);
  }, [error]);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center p-4 text-center">
      <div className="mb-6 rounded-full bg-destructive/10 p-6">
        <AlertCircle className="h-12 w-12 text-destructive" />
      </div>
      <h1 className="font-headline text-3xl font-black uppercase tracking-tight text-foreground">
        Something went wrong
      </h1>
      <p className="mt-4 max-w-md text-muted-foreground font-medium">
        We encountered an unexpected issue while loading the portal. This is often temporary—please try refreshing the page.
      </p>
      
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <Button 
          onClick={() => reset()} 
          className="rounded-full h-12 px-8 font-black uppercase tracking-widest text-xs shadow-lg"
        >
          <RefreshCcw className="mr-2 h-4 w-4" />
          Try Again
        </Button>
        <Button 
          variant="outline" 
          asChild 
          className="rounded-full h-12 px-8 font-black uppercase tracking-widest text-xs"
        >
          <Link href="/">Back to Home</Link>
        </Button>
      </div>

      <div className="mt-12 rounded-2xl bg-muted/50 p-4 border border-border/50 max-w-lg overflow-hidden">
        <p className="text-[10px] font-mono text-muted-foreground break-all opacity-50">
          ID: {error.digest || 'No digest available'}
        </p>
      </div>
    </div>
  );
}
