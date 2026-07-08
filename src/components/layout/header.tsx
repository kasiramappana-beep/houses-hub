'use client';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/common/logo';
import { Menu, LogOut, User as UserIcon } from 'lucide-react';
import { Sheet, SheetContent, SheetTrigger, SheetClose } from '@/components/ui/sheet';
import { useUser, useAuth } from '@/firebase';
import { signOut } from 'firebase/auth';
import { useRouter, usePathname } from 'next/navigation';
import { CurrentLocation } from '@/components/common/current-location';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

/**
 * HEADER COMPONENT
 * Main navigation bar with location awareness and user profile management.
 * Optimized for peak luminosity and vibrant active "routes" in Dark Mode.
 */

const navLinks = [
  { href: '/', label: 'Buy' },
  { href: '/rent', label: 'Rent' },
  { href: '/properties/new', label: 'Sell' },
];

export function Header() {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const handleSignOut = async () => {
    if (auth) {
      await signOut(auth);
      router.push('/');
    }
  };

  const isLinkActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href;
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 shadow-sm transition-colors duration-300">
      <div className="container flex h-16 items-center px-4 mx-auto">
        {/* Desktop Navigation */}
        <div className="flex items-center gap-10">
          <Logo className="hidden md:flex" />
          <nav className="hidden md:flex items-center gap-3 text-sm font-medium">
            {navLinks.map((link) => (
              <Button 
                key={link.href} 
                variant="ghost" 
                asChild 
                size="sm" 
                className={cn(
                  "px-8 py-2.5 transition-all rounded-full", 
                  isLinkActive(link.href) 
                    ? "bg-primary text-primary-foreground font-black shadow-[0_0_40px_-5px_rgba(37,99,235,0.6)] ring-2 ring-primary/90 scale-105" 
                    : "text-foreground/90 font-bold hover:bg-primary/20 hover:text-foreground hover:opacity-100"
                )}
              >
                <Link href={link.href} className="uppercase tracking-[0.2em] text-[10px]">
                  {link.label}
                </Link>
              </Button>
            ))}
          </nav>
        </div>

        {/* Mobile Menu Trigger */}
        <div className="md:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-6 w-6" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[320px] rounded-r-[2.5rem] border-r border-border/50">
              <div className="flex flex-col gap-10 pt-10">
                <Logo />
                <nav className="flex flex-col gap-4">
                  {navLinks.map((link) => (
                    <SheetClose key={link.href} asChild>
                      <Link 
                        href={link.href} 
                        className={cn(
                          "text-2xl font-black transition-all py-4 px-6 rounded-[1.5rem] uppercase tracking-tighter", 
                          isLinkActive(link.href) 
                            ? "bg-primary text-primary-foreground shadow-2xl scale-[1.02]" 
                            : "text-foreground hover:bg-muted"
                        )}
                      >
                        {link.label}
                      </Link>
                    </SheetClose>
                  ))}
                </nav>
              </div>
            </SheetContent>
          </Sheet>
        </div>

        <div className="md:hidden flex-1 flex justify-center">
          <Logo />
        </div>

        {/* Top Right Actions Section */}
        <div className="flex items-center gap-4 sm:gap-8 ml-auto">
          {/* User Profile & Auth */}
          <div className="flex items-center">
            {!isUserLoading && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-11 w-11 rounded-full p-0 overflow-hidden ring-2 ring-primary/50 hover:ring-primary transition-all shadow-md">
                    <Avatar className="h-11 w-11">
                      <AvatarFallback className="bg-primary text-primary-foreground text-sm font-black uppercase">
                        {(user.displayName || user.email || 'U').charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-64 rounded-[1.8rem] shadow-2xl mt-3 p-2 border-border/50" align="end">
                  <DropdownMenuLabel className="p-5">
                    <div className="flex flex-col space-y-1.5">
                      <p className="text-sm font-black leading-none uppercase tracking-tight">{user.displayName || 'User Profile'}</p>
                      <p className="text-[11px] text-muted-foreground truncate opacity-80">{user.email}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="mx-2 opacity-50" />
                  <DropdownMenuItem asChild className="p-4 cursor-pointer rounded-xl focus:bg-primary/10 transition-colors">
                    <Link href="/profile" className="flex items-center font-bold text-xs uppercase tracking-widest">
                      <UserIcon className="mr-4 h-4 w-4 text-primary" /> Dashboard
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="mx-2 opacity-50" />
                  <DropdownMenuItem onClick={handleSignOut} className="p-4 text-destructive cursor-pointer font-black rounded-xl focus:bg-destructive/10 transition-colors">
                    <div className="flex items-center text-xs uppercase tracking-widest">
                      <LogOut className="mr-4 h-4 w-4" /> Sign Out
                    </div>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : !isUserLoading ? (
              <div className="flex items-center gap-3">
                <Button variant="ghost" size="sm" className="hidden sm:inline-flex rounded-full font-black text-[10px] uppercase tracking-[0.2em] px-6" asChild>
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button size="sm" asChild className="rounded-full shadow-xl px-8 font-black text-[10px] uppercase tracking-[0.2em] bg-primary text-primary-foreground hover:scale-105 transition-transform">
                  <Link href="/signup">Join Hub</Link>
                </Button>
              </div>
            ) : null}
          </div>

          {/* ABSOLUTE TOP RIGHT: CURRENT LOCATION DETECTOR */}
          <div className="flex items-center border-l-2 pl-6 border-border/30 h-10">
            <CurrentLocation />
          </div>
        </div>
      </div>
    </header>
  );
}