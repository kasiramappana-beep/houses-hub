'use client';

import { Logo } from '@/components/logo';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Twitter, Facebook, Instagram, Linkedin } from 'lucide-react';
import Link from 'next/link';
import { useState, useEffect } from 'react';

export function Footer() {
  const [year, setYear] = useState(new Date().getFullYear());

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  return (
    <footer className="border-t bg-card text-card-foreground">
      <div className="container mx-auto grid grid-cols-1 gap-8 px-4 py-12 md:grid-cols-4 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-muted-foreground">
            Find your next dream home with RealEstateHub. We make buying and renting easy and enjoyable.
          </p>
          <div className="mt-6">
            <h4 className="font-headline font-semibold">Subscribe to our newsletter</h4>
            <div className="mt-2 flex w-full max-w-sm items-center space-x-2">
              <Input type="email" placeholder="Email" className="bg-background" />
              <Button type="submit" variant="default">Subscribe</Button>
            </div>
          </div>
        </div>
        
        <div>
          <h4 className="font-headline font-semibold">Quick Links</h4>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link href="#" className="text-muted-foreground hover:text-foreground">About Us</Link></li>
            <li><Link href="#" className="text-muted-foreground hover:text-foreground">Contact</Link></li>
            <li><Link href="#" className="text-muted-foreground hover:text-foreground">Blog</Link></li>
            <li><Link href="#" className="text-muted-foreground hover:text-foreground">Careers</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-headline font-semibold">Properties</h4>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link href="#" className="text-muted-foreground hover:text-foreground">For Sale</Link></li>
            <li><Link href="#" className="text-muted-foreground hover:text-foreground">For Rent</Link></li>
            <li><Link href="#" className="text-muted-foreground hover:text-foreground">New Projects</Link></li>
            <li><Link href="#" className="text-muted-foreground hover:text-foreground">Agents</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-headline font-semibold">Follow Us</h4>
          <div className="mt-4 flex space-x-4">
            <Link href="#" className="text-muted-foreground hover:text-foreground"><Twitter size={20} /></Link>
            <Link href="#" className="text-muted-foreground hover:text-foreground"><Facebook size={20} /></Link>
            <Link href="#" className="text-muted-foreground hover:text-foreground"><Instagram size={20} /></Link>
            <Link href="#" className="text-muted-foreground hover:text-foreground"><Linkedin size={20} /></Link>
          </div>
        </div>
      </div>
      <div className="border-t">
        <div className="container mx-auto flex flex-col items-center justify-between px-4 py-4 text-sm text-muted-foreground sm:flex-row">
          <p>&copy; {year} RealEstateHub. All rights reserved.</p>
          <div className="mt-2 flex space-x-4 sm:mt-0">
            <Link href="#" className="hover:text-foreground">Privacy Policy</Link>
            <Link href="#" className="hover:text-foreground">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
