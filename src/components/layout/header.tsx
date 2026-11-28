'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/common/logo';
import { Menu, LogOut, User as UserIcon, Settings, Phone, Pencil, Heart, Sparkles, Bell, LayoutDashboard, UploadCloud, ShieldAlert } from 'lucide-react';
import { Sheet, SheetContent, SheetTrigger, SheetClose } from '@/components/ui/sheet';
import { useUser, useAuth } from '@/firebase';
import { useWishlist } from '@/hooks/use-wishlist';
import { signOut } from 'firebase/auth';
import { useRouter, usePathname } from 'next/navigation';
import { CurrentLocation } from '@/components/common/current-location';
import { NotificationCenter } from '@/components/notifications/notification-center';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';

/**
 * HEADER COMPONENT
 * Main navigation bar with location awareness and user profile management.
 * Optimized for peak luminosity and vibrant active "routes" in Dark Mode.
 * Features: Gmail-style avatar, Settings dropdown, Phone number display, mobile auth buttons.
 */

const navLinks = [
  { href: '/rent', label: 'Rent' },
  { href: '/', label: 'Buy' },
  { href: '/properties/new', label: 'Sell' },
];

/** Returns a vibrant hue-based background color for the avatar based on the user's initial */
function getAvatarColor(initial: string): string {
  const hues: Record<string, string> = {
    A: '4', B: '14', C: '30', D: '45', E: '60', F: '80', G: '100',
    H: '120', I: '140', J: '160', K: '180', L: '200', M: '217',
    N: '235', O: '250', P: '265', Q: '280', R: '300', S: '320',
    T: '335', U: '350', V: '15', W: '55', X: '90', Y: '130', Z: '170',
  };
  const hue = hues[initial.toUpperCase()] ?? '217';
  return `hsl(${hue}, 75%, 48%)`;
}

export function Header() {
  const { user, isUserLoading } = useUser();
  const { count: wishlistCount } = useWishlist();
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

  // Derive avatar letter and color
  const avatarLetter = (user?.displayName || user?.email || user?.phoneNumber || 'U').charAt(0).toUpperCase();
  const avatarBg = getAvatarColor(avatarLetter);

  // Display name shown in dropdown
  const displayName = user?.displayName || user?.phoneNumber || 'User Profile';
  const displaySub = user?.email || user?.phoneNumber || '';

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 shadow-sm transition-colors duration-300 overflow-x-hidden">
      <div className="w-full max-w-7xl mx-auto flex h-16 items-center px-3 sm:px-6">

        {/* ── Desktop Navigation ─────────────────────────────── */}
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
                  'px-8 py-2.5 transition-transform duration-200 ease-out rounded-full select-none will-change-transform [transform:translateZ(0)]',
                  isLinkActive(link.href)
                    ? 'bg-primary text-primary-foreground font-black shadow-md shadow-primary/30 ring-2 ring-primary md:scale-105'
                    : 'text-foreground font-bold hover:bg-primary/15 hover:text-primary md:hover:scale-105'
                )}
              >
                <Link href={link.href} className="uppercase tracking-[0.2em] text-[10px]">
                  {link.label}
                </Link>
              </Button>
            ))}
          </nav>
        </div>

        {/* ── Mobile Menu Trigger ─────────────────────────────── */}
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

                {/* Mobile Nav Links */}
                <nav className="flex flex-col gap-4">
                  {navLinks.map((link) => (
                    <SheetClose key={link.href} asChild>
                      <Link
                        href={link.href}
                        className={cn(
                          'text-2xl font-black transition-all py-4 px-6 rounded-[1.5rem] uppercase tracking-tighter',
                          isLinkActive(link.href)
                            ? 'bg-primary text-primary-foreground shadow-2xl scale-[1.02]'
                            : 'text-foreground hover:bg-muted'
                        )}
                      >
                        {link.label}
                      </Link>
                    </SheetClose>
                  ))}
                </nav>

                {/* Mobile Auth Buttons (shown when not logged in) */}
                {!isUserLoading && !user && (
                  <div className="flex flex-col gap-3 pt-4 border-t border-border/30">
                    <SheetClose asChild>
                      <Link href="/profile?tab=wishlist" className="flex items-center justify-between px-4 py-3 rounded-2xl hover:bg-muted transition-colors text-sm font-bold text-foreground">
                        <div className="flex items-center gap-3">
                          <Heart className="h-4 w-4 text-rose-500 fill-rose-500" />
                          <span>Wishlist</span>
                        </div>
                        {wishlistCount > 0 && (
                          <span className="text-[10px] font-black bg-rose-500/10 text-rose-500 border border-rose-500/20 px-2 py-0.5 rounded-full">
                            {wishlistCount}
                          </span>
                        )}
                      </Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Button variant="outline" asChild className="rounded-2xl h-12 font-black text-xs uppercase tracking-[0.2em]">
                        <Link href="/login">Sign In</Link>
                      </Button>
                    </SheetClose>
                    <SheetClose asChild>
                      <Button asChild className="rounded-2xl h-12 shadow-xl font-black text-xs uppercase tracking-[0.2em] bg-primary text-primary-foreground">
                        <Link href="/signup">Join Hub</Link>
                      </Button>
                    </SheetClose>
                  </div>
                )}

                {/* Mobile — show user info if logged in */}
                {!isUserLoading && user && (
                  <div className="flex flex-col gap-3 pt-4 border-t border-border/30">
                    <div className="flex items-center gap-3 px-2">
                      <div
                        className="h-10 w-10 rounded-full flex items-center justify-center text-white font-black text-sm shrink-0 shadow-md"
                        style={{ backgroundColor: avatarBg }}
                      >
                        {avatarLetter}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-black truncate">{displayName}</p>
                        {displaySub && <p className="text-[11px] text-muted-foreground truncate">{displaySub}</p>}
                      </div>
                    </div>
                    <SheetClose asChild>
                      <Link href="/profile" className="flex items-center gap-3 px-4 py-3 rounded-2xl hover:bg-muted transition-colors text-sm font-bold">
                        <UserIcon className="h-4 w-4 text-primary" /> Dashboard
                      </Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link href="/profile?tab=wishlist" className="flex items-center justify-between px-4 py-3 rounded-2xl hover:bg-muted transition-colors text-sm font-bold text-foreground">
                        <div className="flex items-center gap-3">
                          <Heart className="h-4 w-4 text-rose-500 fill-rose-500" /> Wishlist
                        </div>
                        {wishlistCount > 0 && (
                          <span className="text-[10px] font-black bg-rose-500/10 text-rose-500 border border-rose-500/20 px-2.5 py-0.5 rounded-full">
                            {wishlistCount}
                          </span>
                        )}
                      </Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof window !== 'undefined') {
                            window.dispatchEvent(new CustomEvent('open_welcome_onboarding'));
                          }
                        }}
                        className="flex items-center gap-3 px-4 py-3 rounded-2xl hover:bg-muted transition-colors text-sm font-bold text-foreground text-left w-full"
                      >
                        <Sparkles className="h-4 w-4 text-primary" /> Set Goal &amp; Preferences
                      </button>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link href="/dashboard" className="flex items-center gap-3 px-4 py-3 rounded-2xl hover:bg-muted transition-colors text-sm font-bold">
                        <LayoutDashboard className="h-4 w-4 text-primary" /> My Dashboard
                      </Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link href="/upload" className="flex items-center gap-3 px-4 py-3 rounded-2xl hover:bg-muted transition-colors text-sm font-bold">
                        <UploadCloud className="h-4 w-4 text-primary" /> Upload Listing
                      </Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link href="/admin" className="flex items-center gap-3 px-4 py-3 rounded-2xl hover:bg-muted transition-colors text-sm font-bold text-destructive">
                        <ShieldAlert className="h-4 w-4 text-destructive" /> Admin Moderation
                      </Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link href="/profile?tab=edit" className="flex items-center gap-3 px-4 py-3 rounded-2xl hover:bg-muted transition-colors text-sm font-bold">
                        <Pencil className="h-4 w-4 text-primary" /> Edit Profile
                      </Link>
                    </SheetClose>
                    <SheetClose asChild>
                      <Link href="/profile?tab=settings" className="flex items-center gap-3 px-4 py-3 rounded-2xl hover:bg-muted transition-colors text-sm font-bold">
                        <Settings className="h-4 w-4 text-primary" /> Settings
                      </Link>
                    </SheetClose>
                    <div className="pt-2 border-t border-border/30 flex gap-4 text-xs font-semibold px-4 text-muted-foreground">
                      <SheetClose asChild>
                        <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link href="/terms" className="hover:text-foreground">Terms</Link>
                      </SheetClose>
                    </div>
                    <button
                      onClick={handleSignOut}
                      className="flex items-center gap-3 px-4 py-3 rounded-2xl hover:bg-destructive/10 transition-colors text-sm font-black text-destructive text-left"
                    >
                      <LogOut className="h-4 w-4" /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>

        {/* ── Mobile Logo ─────────────────────────── */}
        <div className="md:hidden flex items-center justify-start ml-1.5 min-w-0 shrink">
          <Logo />
        </div>

        {/* ── Top Right Actions Section ──────────────────────── */}
        <div className="flex items-center gap-1 sm:gap-3 ml-auto shrink-0">

          {/* Interactive Deals & Price Drops Notification Center */}
          <NotificationCenter />

          {/* Direct Wishlist Heart Button (Visible to everyone) */}
          <Button
            variant="ghost"
            size="icon"
            asChild
            className="relative h-9 w-9 sm:h-10 sm:w-10 rounded-full hover:bg-rose-500/10 hover:text-rose-500 transition-all group shrink-0"
            title="View Saved Wishlist"
          >
            <Link href="/profile?tab=wishlist" aria-label="View Wishlist">
              <Heart className={cn("h-4 w-4 sm:h-5 sm:w-5 transition-transform group-hover:scale-110", wishlistCount > 0 ? "fill-rose-500 text-rose-500" : "text-muted-foreground")} />
              {wishlistCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-md animate-in zoom-in-50">
                  {wishlistCount}
                </span>
              )}
            </Link>
          </Button>

          {/* User Profile & Auth */}
          <div className="flex items-center">
            {!isUserLoading && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  {/* Gmail-style avatar button */}
                  <button
                    id="user-avatar-trigger"
                    className="relative h-10 w-10 rounded-full p-0 overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/80 transition-all group"
                    aria-label="User menu"
                  >
                    <div
                      className="h-10 w-10 rounded-full flex items-center justify-center text-white font-black text-[15px] shadow-md ring-2 ring-primary/40 md:group-hover:ring-primary md:group-hover:scale-105 transition-all duration-200"
                      style={{ backgroundColor: avatarBg }}
                    >
                      {avatarLetter}
                    </div>
                  </button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  id="user-dropdown-menu"
                  className="w-64 rounded-[1.8rem] shadow-2xl mt-3 p-2 border-border/50"
                  align="end"
                >
                  {/* Profile Header */}
                  <DropdownMenuLabel className="p-5">
                    <div className="flex items-center gap-3">
                      <div
                        className="h-10 w-10 rounded-full flex items-center justify-center text-white font-black text-sm shrink-0 shadow"
                        style={{ backgroundColor: avatarBg }}
                      >
                        {avatarLetter}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-black leading-none uppercase tracking-tight truncate">
                          {displayName}
                        </p>
                        {displaySub && (
                          <p className="text-[11px] text-muted-foreground truncate opacity-80 mt-1">
                            {displaySub}
                          </p>
                        )}
                        {/* Show phone number separately if email is primary */}
                        {user.email && user.phoneNumber && (
                          <p className="text-[10px] text-muted-foreground truncate opacity-70 mt-0.5 flex items-center gap-1">
                            <Phone className="h-2.5 w-2.5" />
                            {user.phoneNumber}
                          </p>
                        )}
                      </div>
                    </div>
                  </DropdownMenuLabel>

                  <DropdownMenuSeparator className="mx-2 opacity-50" />

                  {/* Dashboard */}
                  <DropdownMenuItem
                    id="dropdown-dashboard"
                    asChild
                    className="p-4 cursor-pointer rounded-xl focus:bg-primary/10 transition-colors"
                  >
                    <Link href="/dashboard" className="flex items-center font-bold text-xs uppercase tracking-widest">
                      <LayoutDashboard className="mr-4 h-4 w-4 text-primary" />
                      My Dashboard
                    </Link>
                  </DropdownMenuItem>

                  {/* Upload Listing */}
                  <DropdownMenuItem
                    id="dropdown-upload"
                    asChild
                    className="p-4 cursor-pointer rounded-xl focus:bg-primary/10 transition-colors"
                  >
                    <Link href="/upload" className="flex items-center font-bold text-xs uppercase tracking-widest">
                      <UploadCloud className="mr-4 h-4 w-4 text-primary" />
                      Upload Listing
                    </Link>
                  </DropdownMenuItem>

                  {/* Admin Panel */}
                  <DropdownMenuItem
                    id="dropdown-admin"
                    asChild
                    className="p-4 cursor-pointer rounded-xl focus:bg-primary/10 transition-colors"
                  >
                    <Link href="/admin" className="flex items-center font-bold text-xs uppercase tracking-widest text-destructive">
                      <ShieldAlert className="mr-4 h-4 w-4 text-destructive" />
                      Admin Panel
                    </Link>
                  </DropdownMenuItem>

                  {/* Wishlist */}
                  <DropdownMenuItem
                    id="dropdown-wishlist"
                    asChild
                    className="p-4 cursor-pointer rounded-xl focus:bg-primary/10 transition-colors"
                  >
                    <Link href="/profile?tab=wishlist" className="flex items-center justify-between font-bold text-xs uppercase tracking-widest text-foreground hover:text-rose-500">
                      <div className="flex items-center">
                        <Heart className="mr-4 h-4 w-4 text-rose-500 fill-rose-500" />
                        Wishlist
                      </div>
                      {wishlistCount > 0 && (
                        <span className="text-[10px] font-black bg-rose-500/10 text-rose-500 border border-rose-500/20 px-2 py-0.5 rounded-full">
                          {wishlistCount}
                        </span>
                      )}
                    </Link>
                  </DropdownMenuItem>

                  {/* Edit Profile */}
                  <DropdownMenuItem
                    id="dropdown-edit-profile"
                    asChild
                    className="p-4 cursor-pointer rounded-xl focus:bg-primary/10 transition-colors"
                  >
                    <Link href="/profile?tab=edit" className="flex items-center font-bold text-xs uppercase tracking-widest">
                      <Pencil className="mr-4 h-4 w-4 text-primary" />
                      Edit Profile
                    </Link>
                  </DropdownMenuItem>

                  {/* Settings */}
                  <DropdownMenuItem
                    id="dropdown-settings"
                    asChild
                    className="p-4 cursor-pointer rounded-xl focus:bg-primary/10 transition-colors"
                  >
                    <Link href="/profile?tab=settings" className="flex items-center font-bold text-xs uppercase tracking-widest">
                      <Settings className="mr-4 h-4 w-4 text-primary" />
                      Settings
                    </Link>
                  </DropdownMenuItem>

                  {/* Goal & Permissions Setup */}
                  <DropdownMenuItem
                    id="dropdown-onboarding"
                    onClick={() => {
                      if (typeof window !== 'undefined') {
                        window.dispatchEvent(new CustomEvent('open_welcome_onboarding'));
                      }
                    }}
                    className="p-4 cursor-pointer rounded-xl focus:bg-primary/10 transition-colors"
                  >
                    <div className="flex items-center font-bold text-xs uppercase tracking-widest text-foreground">
                      <Sparkles className="mr-4 h-4 w-4 text-primary" />
                      Set Goal &amp; Preferences
                    </div>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="mx-2 opacity-50" />

                  {/* Sign Out */}
                  <DropdownMenuItem
                    id="dropdown-signout"
                    onClick={handleSignOut}
                    className="p-4 text-destructive cursor-pointer font-black rounded-xl focus:bg-destructive/10 transition-colors"
                  >
                    <div className="flex items-center text-xs uppercase tracking-widest">
                      <LogOut className="mr-4 h-4 w-4" />
                      Sign Out
                    </div>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

            ) : !isUserLoading ? (
              <div className="flex items-center gap-2 sm:gap-3">
                <Button
                  variant="ghost"
                  size="sm"
                  className="hidden sm:inline-flex rounded-full font-black text-[10px] uppercase tracking-[0.2em] px-6"
                  asChild
                >
                  <Link href="/login">Sign In</Link>
                </Button>
                <Button
                  size="sm"
                  asChild
                  className="hidden xs:inline-flex rounded-full shadow-xl px-4 sm:px-8 font-black text-[10px] uppercase tracking-[0.2em] bg-primary text-primary-foreground md:hover:scale-105 transition-transform duration-200"
                >
                  <Link href="/signup">Join Hub</Link>
                </Button>
              </div>
            ) : null}
          </div>

          {/* Current Location Detector */}
          <div className="flex items-center border-l sm:border-l-2 pl-1.5 sm:pl-6 border-border/30 h-10 shrink-0">
            <CurrentLocation />
          </div>
        </div>
      </div>

      {/* ── Mobile Desktop-Parity Navigation Pills (Rent / Buy / Sell) ──────────────── */}
      <div className="md:hidden border-t border-border/30 bg-background/95 px-3 py-2">
        <nav
          aria-label="Primary Mobile Navigation"
          className="flex items-center justify-center gap-2 max-w-md mx-auto"
        >
          {navLinks.map((link) => (
            <Button
              key={`mobile-top-${link.href}`}
              variant="ghost"
              asChild
              size="sm"
              className={cn(
                'flex-1 min-h-[38px] px-4 py-1.5 transition-transform duration-200 ease-out rounded-full select-none',
                isLinkActive(link.href)
                  ? 'bg-primary text-primary-foreground font-black shadow-md shadow-primary/30 ring-2 ring-primary'
                  : 'text-foreground font-bold bg-muted/40 hover:bg-primary/15 hover:text-primary'
              )}
            >
              <Link href={link.href} className="uppercase tracking-[0.18em] text-[10px]">
                {link.label}
              </Link>
            </Button>
          ))}
        </nav>
      </div>
    </header>
  );
}
