'use client';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/logo';
import { Menu, LogOut, User } from 'lucide-react';
import { Sheet, SheetContent, SheetTrigger, SheetClose } from '@/components/ui/sheet';
import { useUser, useAuth } from '@/firebase';
import { signOut } from 'firebase/auth';
import { useRouter, usePathname } from 'next/navigation';
import { CurrentLocation } from '@/components/current-location';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

const navLinks = [
  { href: '/#buy', label: 'Buy' },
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
    if (href.startsWith('/#')) {
      return pathname === '/';
    }
    return pathname === href;
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-14 items-center px-4">
        {/* Left Section: Logo (Desktop) & Menu (Mobile) */}
        <div className="flex items-center gap-2">
          <div className="md:hidden">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon">
                  <Menu className="h-6 w-6" />
                  <span className="sr-only">Toggle Menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="left">
                <div className="flex flex-col gap-6 pt-6">
                  <Logo />
                  <nav className="flex flex-col gap-4">
                    {navLinks.map((link) => (
                      <SheetClose key={link.href} asChild>
                        <Link
                          href={link.href}
                          className={cn(
                            "text-lg font-medium transition-colors hover:text-foreground",
                            isLinkActive(link.href) ? "text-accent" : "text-muted-foreground"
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
          <div className="hidden md:flex">
            <Logo />
          </div>
        </div>

        {/* Center Section: Navigation (Desktop) & Logo (Mobile) */}
        <div className="flex-1 flex justify-center items-center">
          <nav className="hidden md:flex items-center gap-1 text-sm font-medium">
            {navLinks.map((link) => (
              <Button 
                key={link.href}
                variant="ghost" 
                asChild 
                size="sm"
                className={cn(
                  "px-4 py-2 transition-all rounded-full hover:bg-accent/10 hover:text-accent",
                  isLinkActive(link.href) && "bg-accent/10 text-accent font-bold"
                )}
              >
                <Link href={link.href}>{link.label}</Link>
              </Button>
            ))}
          </nav>
          <div className="md:hidden">
            <Logo />
          </div>
        </div>

        {/* Right Section: Location & Auth */}
        <div className="flex items-center gap-2 sm:gap-3 ml-auto">
          {/* Location Detector - Placed precisely to the left of the profile */}
          <div className="hidden xs:flex">
            <CurrentLocation />
          </div>

          {/* User Auth - Truly at the end of the line */}
          <div className="flex items-center">
            {!isUserLoading && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-10 w-10 rounded-full p-0 overflow-hidden hover:bg-transparent focus-visible:ring-0">
                    <Avatar className="h-10 w-10 border-2 border-primary/20 shadow-md">
                      <AvatarFallback className="bg-zinc-950 text-primary text-base font-black">
                        {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">{user.displayName || 'User'}</p>
                      <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/profile">
                      <User className="mr-2 h-4 w-4" />
                      <span>Profile & History</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleSignOut} className="text-destructive focus:text-destructive">
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sign Out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : !isUserLoading ? (
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" className="hidden sm:inline-flex text-xs h-9 px-4 rounded-full" asChild>
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button size="sm" asChild className="h-9 px-5 text-xs bg-primary hover:bg-primary/90 font-bold rounded-full shadow-lg">
                  <Link href="/signup">Join Hub</Link>
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}