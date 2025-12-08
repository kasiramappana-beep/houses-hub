
'use client';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/logo';
import { Menu, UserCircle } from 'lucide-react';
import { Sheet, SheetContent, SheetTrigger, SheetClose } from '@/components/ui/sheet';
import { useUser, useAuth } from '@/firebase';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { CurrentLocation } from '@/components/current-location';

const navLinks = [
  { href: '/#buy', label: 'Buy' },
  { href: '/rent', label: 'Rent' },
  { href: '/properties/new', label: 'Sell' },
];

export function Header() {
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const router = useRouter();

  const handleSignOut = async () => {
    if (auth) {
      await signOut(auth);
      router.push('/');
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-14 items-center">
          <div className="mr-4 hidden md:flex">
            <Logo />
          </div>

          {/* Mobile Menu */}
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
                          className="text-lg font-medium text-muted-foreground hover:text-foreground"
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

          {/* Mobile Logo */}
          <div className="flex-1 justify-center text-center md:hidden">
              <Logo />
          </div>
          
          <nav className="hidden items-center gap-2 text-sm md:flex">
              <Button variant="ghost" asChild size="sm">
                  <Link href="/#buy">Buy</Link>
              </Button>
              <Button variant="ghost" asChild size="sm">
                  <Link href="/rent">Rent</Link>
              </Button>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/properties/new">Sell</Link>
              </Button>
          </nav>
          
          <div className="flex flex-1 items-center justify-end gap-2 sm:mr-[260px]">
            <div className="hidden sm:flex items-center gap-2">
              {!isUserLoading && user ? (
                <Button onClick={handleSignOut} size="sm">Sign Out</Button>
              ) : !isUserLoading ? (
                <>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/login">Sign In</Link>
                  </Button>
                  <Button size="sm" asChild>
                    <Link href="/signup">Sign Up</Link>
                  </Button>
                </>
              ) : null}
            </div>
            <Button variant="ghost" size="icon" className="sm:hidden">
                <UserCircle className="h-6 w-6" />
                <span className="sr-only">User Profile</span>
            </Button>
          </div>
        </div>
      </header>
      <CurrentLocation />
    </>
  );
}
