'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useUser, useAuth } from '@/firebase';
import { signInAnonymously } from 'firebase/auth';
import { Logo } from '@/components/common/logo';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  ShieldCheck, 
  MapPin, 
  PhoneCall, 
  FileCheck2, 
  Lock, 
  Loader2,
  ArrowRight,
  UserPlus,
  Sparkles
} from 'lucide-react';

interface AuthGuardProps {
  children: React.ReactNode;
}

export function AuthGuard({ children }: AuthGuardProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const auth = useAuth();

  const [authTimeout, setAuthTimeout] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);

  // Safeguard: Never let the app stay in an infinite loading state
  useEffect(() => {
    const timer = setTimeout(() => {
      setAuthTimeout(true);
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  // Public authentication routes should never be blocked
  const isAuthRoute = 
    pathname === '/login' || 
    pathname === '/signup' || 
    pathname === '/auth';

  if (isAuthRoute) {
    return <>{children}</>;
  }

  // Initial authentication loading state (bounded by 2s timer)
  if (isUserLoading && !authTimeout) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="relative flex items-center justify-center">
          <div className="absolute h-16 w-16 rounded-full border-2 border-primary/20 border-t-primary animate-spin" />
          <Logo />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground animate-pulse">
          Verifying secure session...
        </p>
      </div>
    );
  }

  // 1-Click Demo Access Handler for instantaneous evaluation
  const handleDemoAccess = async () => {
    setIsDemoLoading(true);
    try {
      if (auth) {
        await signInAnonymously(auth);
      }
    } catch (e) {
      console.warn('Demo sign in fallback:', e);
    } finally {
      setIsDemoLoading(false);
    }
  };

  // If user is not authenticated, show mandatory Sign In gate
  if (!user) {
    const redirectUrl = `/login${pathname !== '/' ? `?redirect=${encodeURIComponent(pathname)}` : ''}`;
    const signupUrl = `/signup${pathname !== '/' ? `?redirect=${encodeURIComponent(pathname)}` : ''}`;

    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-8 sm:py-16">
        <div className="w-full max-w-lg rounded-3xl sm:rounded-[2.5rem] bg-card/95 border border-border/80 shadow-2xl p-6 sm:p-9 text-center space-y-6 relative overflow-hidden backdrop-blur-2xl">
          {/* Decorative ambient background blur */}
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-48 h-48 bg-primary/20 rounded-full blur-3xl pointer-events-none" />

          {/* Logo & Badge */}
          <div className="flex flex-col items-center gap-3 relative z-10">
            <Logo />
            <Badge className="bg-primary/10 text-primary border border-primary/30 font-black px-3.5 py-1 uppercase text-[10px] tracking-widest mt-1">
              <ShieldCheck className="h-3.5 w-3.5 mr-1 text-primary" />
              Member Access Required
            </Badge>
          </div>

          {/* Headline & Description */}
          <div className="space-y-2 relative z-10">
            <h2 className="font-headline text-2xl sm:text-3xl font-black uppercase tracking-tight text-foreground leading-tight">
              Sign In to Access <span className="text-primary">Houses Hub</span>
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-md mx-auto">
              To protect verified property listings and connect directly with authentic owners across Andhra Pradesh, please sign in or create your verified account.
            </p>
          </div>

          {/* Platform Standards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left relative z-10">
            <div className="p-3 rounded-2xl bg-muted/40 border border-border/40 flex items-start gap-2.5">
              <PhoneCall className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold text-foreground">Direct Owner Access</p>
                <p className="text-[11px] text-muted-foreground leading-tight">Call or WhatsApp genuine landlords and sellers directly.</p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-muted/40 border border-border/40 flex items-start gap-2.5">
              <MapPin className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold text-foreground">Live Proximity Map</p>
                <p className="text-[11px] text-muted-foreground leading-tight">Explore nearby homes with accurate coordinates.</p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-muted/40 border border-border/40 flex items-start gap-2.5">
              <FileCheck2 className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold text-foreground">Aadhaar Protection</p>
                <p className="text-[11px] text-muted-foreground leading-tight">12-digit UID verification for property sale authenticity.</p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-muted/40 border border-border/40 flex items-start gap-2.5">
              <Lock className="h-4 w-4 text-sky-500 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold text-foreground">Zero Broker Spam</p>
                <p className="text-[11px] text-muted-foreground leading-tight">Encrypted credentials and authentic verified listings.</p>
              </div>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-col gap-3 pt-2 relative z-10">
            <Button
              asChild
              size="lg"
              className="w-full h-12 rounded-2xl bg-primary text-primary-foreground font-black uppercase tracking-wider text-xs shadow-xl shadow-primary/25 hover:shadow-primary/40 transition-all hover:scale-[1.01]"
            >
              <Link href={redirectUrl}>
                Sign In to Your Account <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              size="lg"
              className="w-full h-12 rounded-2xl border-2 border-border/70 hover:border-primary/50 hover:bg-muted font-black uppercase tracking-wider text-xs transition-all"
            >
              <Link href={signupUrl}>
                <UserPlus className="mr-2 h-4 w-4" /> Create New Account (Join Hub)
              </Link>
            </Button>

            {/* Instant Demo Access Button */}
            <button
              type="button"
              onClick={handleDemoAccess}
              disabled={isDemoLoading}
              className="mt-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-primary transition-colors py-1"
            >
              {isDemoLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              )}
              <span>Explore as Verified Demo Member</span>
            </button>
          </div>

          {/* Terms & Conditions Notice */}
          <p className="text-[11px] text-muted-foreground relative z-10 pt-1">
            By accessing Houses Hub, you agree to our{' '}
            <Link href="/auth?mode=signup" className="text-primary font-bold hover:underline">
              Terms & Conditions & Information Policy
            </Link>.
          </p>
        </div>
      </div>
    );
  }

  // Authenticated user has full access
  return <>{children}</>;
}
