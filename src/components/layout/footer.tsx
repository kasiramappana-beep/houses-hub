'use client';

import { Logo } from '@/components/common/logo';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Twitter, Facebook, Instagram, Linkedin, Send } from 'lucide-react';
import Link from 'next/link';
import { useState, useEffect } from 'react';

/**
 * FOOTER COMPONENT
 * Global footer with unified logo and subscription portal.
 */

export function Footer() {
  const [year, setYear] = useState(new Date().getFullYear());

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  return (
    <footer className="border-t bg-card text-card-foreground">
      <div className="container mx-auto grid grid-cols-1 gap-12 px-4 py-20 md:grid-cols-4 lg:grid-cols-5">
        <div className="lg:col-span-2 space-y-6">
          <Logo />
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            Andhra Pradesh's most trusted property portal. We connect buyers, sellers, and tenants with high-quality living spaces.
          </p>
          <div className="pt-4">
            <h4 className="font-headline text-xs font-black uppercase tracking-widest mb-4">Stay Updated</h4>
            <div className="flex w-full max-w-sm items-center space-x-2">
              <Input type="email" placeholder="Enter your email" className="bg-background rounded-full px-5 h-11 border-none ring-1 ring-border/50" />
              <Button type="submit" size="icon" className="rounded-full h-11 w-11 shrink-0"><Send className="h-4 w-4" /></Button>
            </div>
          </div>
        </div>
        
        <div>
          <h4 className="font-headline text-xs font-black uppercase tracking-widest mb-6">Company</h4>
          <ul className="space-y-4 text-sm font-medium">
            <li><Link href="#" className="text-muted-foreground hover:text-primary transition-colors">About Us</Link></li>
            <li><Link href="#" className="text-muted-foreground hover:text-primary transition-colors">Contact</Link></li>
            <li><Link href="#" className="text-muted-foreground hover:text-primary transition-colors">Blog & News</Link></li>
            <li><Link href="#" className="text-muted-foreground hover:text-primary transition-colors">Careers</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-headline text-xs font-black uppercase tracking-widest mb-6">Services</h4>
          <ul className="space-y-4 text-sm font-medium">
            <li><Link href="/" className="text-muted-foreground hover:text-primary transition-colors">Buy Property</Link></li>
            <li><Link href="/rent" className="text-muted-foreground hover:text-primary transition-colors">Rent Homes</Link></li>
            <li><Link href="/properties/new" className="text-muted-foreground hover:text-primary transition-colors">List Your Home</Link></li>
            <li><Link href="#" className="text-muted-foreground hover:text-primary transition-colors">Partner Agents</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-headline text-xs font-black uppercase tracking-widest mb-6">Social</h4>
          <div className="flex space-x-4">
            <Button variant="outline" size="icon" className="rounded-full h-10 w-10 border-border/50 hover:bg-primary hover:text-white transition-all"><Twitter size={18} /></Button>
            <Button variant="outline" size="icon" className="rounded-full h-10 w-10 border-border/50 hover:bg-primary hover:text-white transition-all"><Facebook size={18} /></Button>
            <Button variant="outline" size="icon" className="rounded-full h-10 w-10 border-border/50 hover:bg-primary hover:text-white transition-all"><Instagram size={18} /></Button>
          </div>
        </div>
      </div>
      
      <div className="border-t border-border/50">
        <div className="container mx-auto flex flex-col items-center justify-between px-4 py-8 text-xs font-bold uppercase tracking-widest text-muted-foreground/60 sm:flex-row gap-4">
          <p>&copy; {year} Houses Hub. Engineered with Pride.</p>
          <div className="flex gap-8">
            <Link href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-foreground transition-colors">Terms of Use</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
