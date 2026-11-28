'use client';

/**
 * @fileOverview MOBILE BOTTOM NAVIGATION BAR
 * Dedicated thumb-friendly mobile navigation for smartphones (screens < 768px).
 * Gives users instant 1-tap navigation between Buy, Rent, Sell, and Account.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, KeyRound, PlusCircle, User as UserIcon, Sparkles } from 'lucide-react';
import { useUser } from '@/firebase';
import { cn } from '@/lib/utils';

export function MobileBottomNav() {
  const pathname = usePathname();
  const { user, isUserLoading } = useUser();

  const navItems = [
    {
      label: 'Rent',
      href: '/rent',
      icon: KeyRound,
      isActive: pathname === '/rent',
    },
    {
      label: 'Buy',
      href: '/',
      icon: Home,
      isActive: pathname === '/',
    },
    {
      label: 'Sell',
      href: '/properties/new',
      icon: PlusCircle,
      isActive: pathname === '/properties/new',
      isHighlight: true,
    },
    {
      label: user ? 'Account' : 'Sign In',
      href: user ? '/profile' : '/login',
      icon: UserIcon,
      isActive: pathname.startsWith('/profile') || pathname === '/login' || pathname === '/signup' || pathname === '/auth',
    },
  ];

  return (
    <nav 
      aria-label="Mobile Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-background/95 backdrop-blur-2xl border-t border-border/60 shadow-[0_-8px_30px_rgba(0,0,0,0.4)] px-2 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]"
    >
      <div className="flex items-center justify-around max-w-md mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = item.isActive;
          
          if (item.isHighlight) {
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex flex-col items-center justify-center -mt-5 group"
              >
                <div className={cn(
                  "flex items-center justify-center h-12 w-12 rounded-full shadow-lg transition-transform duration-200 group-active:scale-95",
                  active
                    ? "bg-primary text-primary-foreground ring-4 ring-primary/30 shadow-primary/40 scale-105"
                    : "bg-primary text-primary-foreground shadow-primary/20 hover:scale-105"
                )}>
                  <Icon className="h-6 w-6 stroke-[2.5]" />
                </div>
                <span className={cn(
                  "text-[10px] font-black uppercase tracking-wider mt-1 transition-colors",
                  active ? "text-primary font-extrabold" : "text-muted-foreground"
                )}>
                  {item.label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center py-1 px-3 rounded-2xl transition-all duration-200 active:scale-95 min-w-[64px]",
                active
                  ? "text-primary font-black bg-primary/10"
                  : "text-muted-foreground hover:text-foreground font-semibold"
              )}
            >
              <div className="relative">
                <Icon className={cn("h-5 w-5 transition-transform", active && "scale-110 stroke-[2.5]")} />
                {active && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-primary" />
                )}
              </div>
              <span className="text-[10px] uppercase tracking-wider mt-1">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

