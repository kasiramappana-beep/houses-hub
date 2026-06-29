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
      <div className="container flex h-14 items-center gap-4">
        <div className="mr-4 hidden md:flex">
          <Logo />
        </div>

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
                  {!isUserLoading && user && (
                     <SheetClose asChild>
                       <Link 
                         href="/profile" 
                         className={cn(
                           "text-lg font-medium transition-colors hover:text-foreground",
                           pathname === '/profile' ? "text-accent" : "text-muted-foreground"
                         )}
                       >
                         My Profile
                       </Link>
                     </SheetClose>
                  )}
                </nav>
              </div>
            </SheetContent>
          </Sheet>
        </div>

        <div className="flex-1 justify-center text-center md:hidden">
            <Logo />
        </div>
        
        <nav className="hidden items-center gap-2 text-sm md:flex">
            <Button 
              variant="ghost" 
              asChild 
              size="sm"
              className={cn(isLinkActive('/#buy') && "bg-accent/10 text-accent font-bold")}
            >
                <Link href="/#buy">Buy</Link>
            </Button>
            <Button 
              variant="ghost" 
              asChild 
              size="sm"
              className={cn(isLinkActive('/rent') && "bg-accent/10 text-accent font-bold")}
            >
                <Link href="/rent">Rent</Link>
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              asChild
              className={cn(isLinkActive('/properties/new') && "bg-accent/10 text-accent font-bold")}
            >
              <Link href="/properties/new">Sell</Link>
            </Button>
        </nav>
        
        <div className="flex items-center gap-2 ml-auto">
          {/* Auth Section */}
          <div className="flex items-center gap-2">
            {!isUserLoading && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback>{(user.displayName || 'U').charAt(0).toUpperCase()}</AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">{user.displayName || 'User'}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/profile">
                      <User className="mr-2 h-4 w-4" />
                      <span>Profile & History</span>
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleSignOut}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sign Out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : !isUserLoading ? (
              <div className="flex items-center gap-1 sm:gap-2">
                <Button variant="ghost" size="sm" className="hidden sm:inline-flex" asChild>
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button size="sm" asChild className="h-8 px-3 text-xs sm:h-9 sm:px-4 sm:text-sm">
                  <Link href="/signup">Sign Up</Link>
                </Button>
              </div>
            ) : null}
          </div>

          {/* Location Section - Visible on all screens, top right corner */}
          <div className="flex items-center">
            <CurrentLocation />
          </div>
        </div>
      </div>
    </header>
  );
}
