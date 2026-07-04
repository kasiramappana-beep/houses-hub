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
 * Navigation logic enhanced for brightness and high contrast in dark mode.
 * Routes are now distinctly highlighted for clarity.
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
    <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 shadow-sm">
      <div className="container flex h-16 items-center px-4">
        {/* Desktop Navigation */}
        <div className="flex items-center gap-8">
          <Logo className="hidden md:flex" />
          <nav className="hidden md:flex items-center gap-2 text-sm font-medium">
            {navLinks.map((link) => (
              <Button 
                key={link.href} 
                variant="ghost" 
                asChild 
                size="sm" 
                className={cn(
                  "px-6 py-2 transition-all rounded-full hover:bg-primary/20", 
                  isLinkActive(link.href) 
                    ? "bg-primary text-primary-foreground font-black shadow-lg ring-2 ring-primary/40 scale-105" 
                    : "text-foreground font-bold opacity-80 hover:opacity-100"
                )}
              >
                <Link href={link.href}>{link.label}</Link>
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
            <SheetContent side="left" className="w-[300px] rounded-r-[2rem]">
              <div className="flex flex-col gap-8 pt-8">
                <Logo />
                <nav className="flex flex-col gap-4">
                  {navLinks.map((link) => (
                    <SheetClose key={link.href} asChild>
                      <Link 
                        href={link.href} 
                        className={cn(
                          "text-xl font-black transition-colors py-3 px-5 rounded-2xl", 
                          isLinkActive(link.href) 
                            ? "bg-primary text-primary-foreground" 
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
        <div className="flex items-center gap-3 sm:gap-6 ml-auto">
          {/* User Profile & Auth */}
          <div className="flex items-center">
            {!isUserLoading && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-10 w-10 rounded-full p-0 overflow-hidden ring-2 ring-primary/30 hover:ring-primary transition-all">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-primary text-primary-foreground text-sm font-black">
                        {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56 rounded-2xl shadow-xl mt-2" align="end">
                  <DropdownMenuLabel className="p-4">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-bold leading-none">{user.displayName || 'User'}</p>
                      <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="p-3 cursor-pointer">
                    <Link href="/profile"><UserIcon className="mr-3 h-4 w-4" /> Dashboard</Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSignOut} className="p-3 text-destructive cursor-pointer font-bold">
                    <LogOut className="mr-3 h-4 w-4" /> Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : !isUserLoading ? (
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" className="hidden sm:inline-flex rounded-full font-black text-xs uppercase tracking-widest" asChild>
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button size="sm" asChild className="rounded-full shadow-lg px-6 font-black text-xs uppercase tracking-widest bg-primary hover:bg-primary/90">
                  <Link href="/signup">Join Hub</Link>
                </Button>
              </div>
            ) : null}
          </div>

          {/* ABSOLUTE TOP RIGHT: CURRENT LOCATION DETECTOR */}
          <div className="flex items-center border-l pl-4 border-border/50">
            <CurrentLocation />
          </div>
        </div>
      </div>
    </header>
  );
}