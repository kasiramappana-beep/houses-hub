'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RefreshCcw } from 'lucide-react';

/**
 * GLOBAL ERROR BOUNDARY
 * Catches top-level critical errors and provides a consistent high-contrast recovery UI.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the critical error for debugging purposes
    console.error('Global Critical Error:', error);
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="bg-background text-foreground antialiased font-body">
        <div className="flex min-h-screen flex-col items-center justify-center p-4 text-center">
          <div className="mb-8 rounded-full bg-destructive/20 p-8 ring-4 ring-destructive/20 animate-pulse">
            <AlertTriangle className="h-16 w-16 text-destructive" />
          </div>
          <h1 className="font-headline text-4xl font-black uppercase tracking-tighter text-foreground mb-4">
            System Interrupted
          </h1>
          <p className="max-w-md text-muted-foreground font-medium text-lg mb-10 leading-relaxed">
            A critical system exception occurred. We are working to restore your portal session. Please refresh to continue.
          </p>
          
          <Button 
            onClick={() => reset()} 
            size="lg"
            className="rounded-full h-16 px-12 font-black uppercase tracking-[0.2em] text-xs shadow-2xl transition-all hover:scale-105 bg-primary text-primary-foreground"
          >
            <RefreshCcw className="mr-3 h-5 w-5" />
            Reconnect Portal
          </Button>

          {error.digest && (
            <p className="mt-12 font-mono text-[10px] text-muted-foreground opacity-30 uppercase tracking-widest">
              Trace ID: {error.digest}
            </p>
          )}
        </div>
      </body>
    </html>
  );
}