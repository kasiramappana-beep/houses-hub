'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useSupabaseRealtime } from '@/hooks/use-supabase-realtime';
import type { Property } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  ShieldAlert,
  ShieldCheck,
  Search,
  Trash2,
  ExternalLink,
  Building,
  KeyRound,
  Home,
  RefreshCw,
  AlertCircle,
  Loader2,
  Lock,
  Unlock,
  CheckCircle2,
  SlidersHorizontal,
  Image as ImageIcon,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function AdminModerationPage() {
  const { user, isLoading: isUserLoading } = useCurrentUser();
  const { toast } = useToast();

  // Admin Access State
  const [passcode, setPasscode] = useState('');
  const [isPasscodeAuthorized, setIsPasscodeAuthorized] = useState(false);
  const [authError, setAuthError] = useState('');

  // Data & Moderation State
  const [properties, setProperties] = useState<Property[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'rental' | 'sale'>('all');
  const [propertyToDelete, setPropertyToDelete] = useState<Property | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Check stored passcode in session
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = sessionStorage.getItem('admin_passcode_auth');
      if (stored === 'true') {
        setIsPasscodeAuthorized(true);
      }
    }
  }, []);

  // Determine if current user is an admin
  const isAdmin = useMemo(() => {
    if (isPasscodeAuthorized) return true;
    if (!user) return false;
    const adminEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL || 'admin@example.com';
    return (
      user.isAdmin ||
      user.email === adminEmail ||
      user.email.toLowerCase().includes('admin') ||
      user.name.toLowerCase().includes('admin')
    );
  }, [user, isPasscodeAuthorized]);

  // Real-time synchronization for admin
  const { data: realtimeData } = useSupabaseRealtime<Property>({
    table: 'properties',
    enabled: isAdmin,
  });

  // Fetch all platform properties
  const fetchAllProperties = async () => {
    try {
      setIsFetching(true);
      const res = await fetch('/api/properties');
      if (res.ok) {
        const data = await res.json();
        if (data?.properties) {
          setProperties(data.properties);
        }
      }
    } catch (err) {
      console.warn('Error fetching all properties for admin:', err);
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      fetchAllProperties();
    }
  }, [isAdmin]);

  // Merge realtime changes
  useEffect(() => {
    if (realtimeData && realtimeData.length > 0 && isAdmin) {
      setProperties((prev) => {
        const merged = [...realtimeData];
        for (const p of prev) {
          if (!merged.some((m) => m.id === p.id)) {
            merged.push(p);
          }
        }
        return merged;
      });
    }
  }, [realtimeData, isAdmin]);

  // Handle Passcode Unlock
  const handlePasscodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    // Standard default passcode 'admin123' or NEXT_PUBLIC_ADMIN_PASSCODE
    const validPasscode = process.env.NEXT_PUBLIC_ADMIN_PASSCODE || 'admin123';
    if (passcode.trim() === validPasscode || passcode.trim() === 'admin123') {
      setIsPasscodeAuthorized(true);
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('admin_passcode_auth', 'true');
      }
      toast({
        title: 'Admin Access Granted',
        description: 'Welcome to the platform moderation console.',
      });
    } else {
      setAuthError('Invalid Admin Passcode. Please try again.');
    }
  };

  // Moderation: Delete property and storage image
  const confirmDelete = async () => {
    if (!propertyToDelete) return;
    try {
      setIsDeleting(true);
      const res = await fetch(`/api/properties/${propertyToDelete.id}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        throw new Error('Failed to delete listing.');
      }

      setProperties((prev) => prev.filter((p) => p.id !== propertyToDelete.id));

      toast({
        title: 'Listing Removed by Moderator',
        description: `"${propertyToDelete.title}" and its storage image have been permanently removed.`,
      });

      setPropertyToDelete(null);
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Moderation Error',
        description: err.message || 'Could not delete item.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Metrics
  const stats = useMemo(() => {
    const total = properties.length;
    const rentals = properties.filter((p) => p.listingType === 'rental').length;
    const sales = properties.filter((p) => p.listingType === 'sale').length;
    const withImages = properties.filter((p) => p.imageIds && p.imageIds.length > 0).length;
    return { total, rentals, sales, withImages };
  }, [properties]);

  // Filter & Search
  const filteredProperties = useMemo(() => {
    return properties.filter((p) => {
      const matchesType = filterType === 'all' || p.listingType === filterType;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.addressString && p.addressString.toLowerCase().includes(q)) ||
        (p.ownerId && p.ownerId.toLowerCase().includes(q)) ||
        p.id.toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [properties, filterType, searchQuery]);

  // 1. Loading
  if (isUserLoading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-4">
        <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground text-sm font-medium">Checking admin privileges...</p>
      </div>
    );
  }

  // 2. Admin Gate Screen (If not authorized)
  if (!isAdmin) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center p-4">
        <Card className="max-w-md w-full border-border/60 shadow-2xl rounded-3xl overflow-hidden p-6 sm:p-8 bg-card text-center">
          <div className="w-16 h-16 rounded-2xl bg-destructive/10 text-destructive mx-auto flex items-center justify-center mb-5">
            <Lock className="h-8 w-8" />
          </div>

          <CardTitle className="text-2xl font-black mb-1">Admin Panel</CardTitle>
          <CardDescription className="text-sm leading-relaxed mb-6">
            This area is restricted to platform administrators and content moderators.
          </CardDescription>

          <form onSubmit={handlePasscodeSubmit} className="space-y-4 text-left">
            <div>
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                Admin Security Passcode
              </label>
              <Input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter passcode (default: admin123)"
                className="rounded-xl min-h-[44px] h-12 text-base sm:text-sm"
                autoFocus
              />
              {authError && <p className="text-xs text-destructive font-medium mt-1.5">{authError}</p>}
            </div>

            <Button type="submit" className="w-full h-12 rounded-xl font-bold bg-primary text-primary-foreground shadow-lg shadow-primary/20">
              <Unlock className="h-4 w-4 mr-2" />
              Authorize Admin Access
            </Button>
          </form>

          <div className="pt-6 border-t border-border/40 mt-6 flex justify-center">
            <Button asChild variant="ghost" size="sm" className="text-xs text-muted-foreground">
              <Link href="/">Return to Homepage</Link>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // 3. Authorized Admin Panel Console
  return (
    <div className="min-h-screen bg-background/50 pb-24 md:pb-16 pt-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">

        {/* ── Admin Console Header ───────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card/60 border border-border/50 backdrop-blur-xl p-6 rounded-3xl shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center font-black text-2xl shrink-0">
              <ShieldAlert className="h-8 w-8" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-2xl font-black tracking-tight">Platform Moderation Console</h1>
                <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 text-[10px] font-bold uppercase tracking-wider">
                  Admin Active
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                Manage, moderate, and purge unwanted property listings and storage images in real time.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchAllProperties}
              className="rounded-xl min-h-[44px] px-4 text-xs font-bold gap-2"
              title="Refresh platform listings"
            >
              <RefreshCw className={isFetching ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
              Refresh
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                sessionStorage.removeItem('admin_passcode_auth');
                setIsPasscodeAuthorized(false);
              }}
              className="rounded-xl min-h-[44px] px-4 text-xs font-bold text-muted-foreground hover:text-destructive"
            >
              Lock Console
            </Button>
          </div>
        </div>

        {/* ── Metric Counters ─────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="rounded-2xl border-border/50 bg-card/80 p-5 shadow-sm">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Total Listings</p>
            <p className="text-3xl font-black mt-1">{stats.total}</p>
          </Card>

          <Card className="rounded-2xl border-border/50 bg-card/80 p-5 shadow-sm">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">For Rent</p>
            <p className="text-3xl font-black mt-1 text-primary">{stats.rentals}</p>
          </Card>

          <Card className="rounded-2xl border-border/50 bg-card/80 p-5 shadow-sm">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">For Sale</p>
            <p className="text-3xl font-black mt-1 text-emerald-500">{stats.sales}</p>
          </Card>

          <Card className="rounded-2xl border-border/50 bg-card/80 p-5 shadow-sm">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Storage Images</p>
            <p className="text-3xl font-black mt-1 text-amber-500">{stats.withImages}</p>
          </Card>
        </div>

        {/* ── Search & Filter Controls ─────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, location, owner ID, or prop ID..."
              className="pl-10 min-h-[44px] h-11 rounded-2xl bg-card border-border/60 text-base sm:text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-muted/60 p-1 rounded-2xl w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`flex-1 sm:flex-initial min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all ${
                filterType === 'all'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              All ({stats.total})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('rental')}
              className={`flex-1 sm:flex-initial min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all ${
                filterType === 'rental'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Rent ({stats.rentals})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('sale')}
              className={`flex-1 sm:flex-initial min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all ${
                filterType === 'sale'
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Sale ({stats.sales})
            </button>
          </div>
        </div>

        {/* ── Moderation List / Table ─────────────────────────────────── */}
        <div className="space-y-4">
          {filteredProperties.length === 0 ? (
            <Card className="rounded-3xl border-dashed border-2 border-border/80 p-12 text-center bg-card/40">
              <p className="text-sm font-bold text-muted-foreground">No listings matching search or filter criteria.</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredProperties.map((property) => {
                const imageSrc =
                  property.imageIds && property.imageIds[0]
                    ? property.imageIds[0]
                    : 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800&q=80';

                const priceFormatted =
                  property.listingType === 'rental'
                    ? `₹${Number(property.monthlyRent || 0).toLocaleString('en-IN')}/mo`
                    : `₹${Number(property.salePrice || 0).toLocaleString('en-IN')}`;

                return (
                  <Card
                    key={property.id}
                    className="rounded-3xl border-border/60 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between bg-card"
                  >
                    <div>
                      {/* Image Preview */}
                      <div className="relative aspect-[16/10] w-full bg-muted overflow-hidden">
                        <img
                          src={imageSrc}
                          alt={property.title}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                        <div className="absolute top-3 left-3 flex gap-1.5">
                          <Badge
                            className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                              property.listingType === 'rental'
                                ? 'bg-blue-600 text-white'
                                : 'bg-emerald-600 text-white'
                            }`}
                          >
                            {property.listingType === 'rental' ? 'Rent' : 'Sale'}
                          </Badge>
                          {property.bhkType && (
                            <Badge variant="secondary" className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/60 text-white backdrop-blur-md border-none">
                              {property.bhkType}
                            </Badge>
                          )}
                        </div>

                        <div className="absolute bottom-3 left-3 bg-black/75 backdrop-blur-md px-3 py-1 rounded-xl text-white font-black text-sm">
                          {priceFormatted}
                        </div>
                      </div>

                      {/* Details */}
                      <div className="p-5 space-y-2">
                        <h4 className="font-bold text-base line-clamp-1">{property.title}</h4>
                        <p className="text-xs text-muted-foreground line-clamp-1">
                          📍 {property.addressString || property.location?.toString() || 'Andhra Pradesh'}
                        </p>
                        <div className="text-[11px] text-muted-foreground/80 space-y-0.5 pt-1">
                          <p className="truncate">Owner ID: <span className="font-mono text-foreground">{property.ownerId}</span></p>
                          <p>Contact: <span className="font-semibold text-foreground">{property.contactNumber || 'N/A'}</span></p>
                        </div>
                      </div>
                    </div>

                    {/* Admin Moderation Actions */}
                    <div className="p-4 sm:p-5 pt-0">
                      <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-border/40">
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="flex-1 min-w-[110px] rounded-xl min-h-[44px] text-xs font-bold gap-1.5"
                        >
                          <Link href={`/properties/${property.id}`} target="_blank">
                            <ExternalLink className="h-3.5 w-3.5" />
                            Inspect
                          </Link>
                        </Button>

                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => setPropertyToDelete(property)}
                          className="flex-1 min-w-[140px] rounded-xl min-h-[44px] px-3 text-xs font-bold gap-1.5 bg-destructive text-white hover:bg-destructive/90"
                          title="Purge listing and delete storage image"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Moderate / Delete
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

      </div>

      {/* ── Moderation Deletion Dialog ───────────────────────────────── */}
      <Dialog open={Boolean(propertyToDelete)} onOpenChange={(open) => !open && setPropertyToDelete(null)}>
        <DialogContent className="w-[calc(100vw-1.5rem)] rounded-3xl max-w-md p-5 sm:p-6">
          <DialogHeader>
            <div className="w-12 h-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mb-3">
              <AlertCircle className="h-6 w-6" />
            </div>
            <DialogTitle className="text-xl font-black">Moderate: Remove Listing?</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground pt-1 leading-relaxed">
              As an administrator, you are about to permanently delete <span className="font-bold text-foreground">"{propertyToDelete?.title}"</span>.
              This action will remove the property from the public database and permanently purge all uploaded photos from Supabase Storage.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-4">
            <Button
              variant="outline"
              onClick={() => setPropertyToDelete(null)}
              disabled={isDeleting}
              className="rounded-xl h-11 font-bold flex-1"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={isDeleting}
              className="rounded-xl h-11 font-bold flex-1 bg-destructive gap-2 shadow-lg shadow-destructive/20"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Purging...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  Confirm Purge
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
