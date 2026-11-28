'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useSupabaseRealtime } from '@/hooks/use-supabase-realtime';
import type { Property } from '@/lib/types';
import { Button } from '@/components/ui/button';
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
  PlusCircle,
  Trash2,
  ExternalLink,
  Home,
  Building,
  KeyRound,
  MapPin,
  Calendar,
  AlertCircle,
  Loader2,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function UserDashboardPage() {
  const router = useRouter();
  const { user, isLoading: isUserLoading, isAuthenticated } = useCurrentUser();
  const { toast } = useToast();

  const [properties, setProperties] = useState<Property[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [propertyToDelete, setPropertyToDelete] = useState<Property | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'rental' | 'sale'>('all');

  // Realtime hook listening for updates
  const { data: realtimeData } = useSupabaseRealtime<Property>({
    table: 'properties',
    enabled: isAuthenticated && Boolean(user?.userId),
  });

  // Initial fetch of properties belonging to this user
  const fetchUserProperties = async () => {
    if (!user?.userId) return;
    try {
      setIsFetching(true);
      const res = await fetch(`/api/properties?ownerId=${user.userId}`);
      if (res.ok) {
        const data = await res.json();
        if (data?.properties) {
          setProperties(data.properties);
        }
      }
    } catch (err) {
      console.warn('Error fetching user properties:', err);
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    if (user?.userId) {
      fetchUserProperties();
    } else if (!isUserLoading) {
      setIsFetching(false);
    }
  }, [user?.userId, isUserLoading]);

  // Synchronize with realtime data updates
  useEffect(() => {
    if (realtimeData && realtimeData.length > 0 && user?.userId) {
      const userItems = realtimeData.filter((item) => (item as any).owner_id === user.userId || item.ownerId === user.userId);
      if (userItems.length > 0) {
        setProperties((prev) => {
          const merged = [...userItems];
          // Keep existing properties that haven't been deleted
          for (const p of prev) {
            if (!merged.some((m) => m.id === p.id)) {
              merged.push(p);
            }
          }
          return merged;
        });
      }
    }
  }, [realtimeData, user?.userId]);

  // Filter properties
  const displayedProperties = useMemo(() => {
    if (filterType === 'all') return properties;
    return properties.filter((p) => p.listingType === filterType);
  }, [properties, filterType]);

  // Statistics
  const stats = useMemo(() => {
    const total = properties.length;
    const rentals = properties.filter((p) => p.listingType === 'rental').length;
    const sales = properties.filter((p) => p.listingType === 'sale').length;
    return { total, rentals, sales };
  }, [properties]);

  // Delete property action
  const confirmDelete = async () => {
    if (!propertyToDelete) return;
    try {
      setIsDeleting(true);
      const res = await fetch(`/api/properties/${propertyToDelete.id}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        throw new Error('Failed to delete property');
      }

      // Remove from local state
      setProperties((prev) => prev.filter((p) => p.id !== propertyToDelete.id));

      toast({
        title: 'Listing Deleted',
        description: `"${propertyToDelete.title}" and its uploaded images have been permanently removed.`,
      });

      setPropertyToDelete(null);
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Delete Failed',
        description: err.message || 'Could not delete property. Please try again.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // 1. Loading screen
  if (isUserLoading) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center p-4">
        <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground text-sm font-medium">Loading your dashboard...</p>
      </div>
    );
  }

  // 2. Unauthenticated Gate
  if (!isAuthenticated || !user) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-4">
        <Card className="max-w-md w-full border-border/60 shadow-xl rounded-3xl overflow-hidden text-center p-6 sm:p-8">
          <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-5 text-primary">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <CardTitle className="text-2xl font-black mb-2">User Dashboard</CardTitle>
          <CardDescription className="text-sm leading-relaxed mb-6">
            Please sign in to view your real-time property listings, manage uploaded items, and track your active posts.
          </CardDescription>
          <div className="flex flex-col sm:flex-row gap-3">
            <Button asChild className="flex-1 rounded-xl h-12 font-bold shadow-md shadow-primary/20">
              <Link href="/login?redirect=/dashboard">Sign In</Link>
            </Button>
            <Button asChild variant="outline" className="flex-1 rounded-xl h-12 font-bold">
              <Link href="/signup?redirect=/dashboard">Create Account</Link>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background/50 pb-24 md:pb-16 pt-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">

        {/* ── Dashboard Header ────────────────────────────────────────── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card/60 border border-border/50 backdrop-blur-xl p-6 rounded-3xl shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-primary to-primary/60 text-white flex items-center justify-center font-black text-2xl shadow-lg shadow-primary/20 shrink-0">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight">{user.name}</h1>
                <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[10px] font-bold uppercase tracking-wider">
                  Verified Owner
                </Badge>
              </div>
              <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                {user.email || user.phoneNumber}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={fetchUserProperties}
              className="rounded-xl h-10 px-3 text-xs font-bold gap-2"
              title="Refresh listings"
            >
              <RefreshCw className={isFetching ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
              Refresh
            </Button>
            <Button
              asChild
              className="rounded-xl h-10 px-4 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-md shadow-primary/25 gap-2"
            >
              <Link href="/upload">
                <PlusCircle className="h-4 w-4" />
                Upload New Property
              </Link>
            </Button>
          </div>
        </div>

        {/* ── Statistics Overview Cards ────────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="rounded-2xl border-border/50 bg-card/80 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Total Listings</p>
                <p className="text-3xl font-black mt-1">{stats.total}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                <Building className="h-6 w-6" />
              </div>
            </div>
          </Card>

          <Card className="rounded-2xl border-border/50 bg-card/80 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">For Rent</p>
                <p className="text-3xl font-black mt-1 text-primary">{stats.rentals}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                <KeyRound className="h-6 w-6" />
              </div>
            </div>
          </Card>

          <Card className="rounded-2xl border-border/50 bg-card/80 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">For Sale</p>
                <p className="text-3xl font-black mt-1 text-emerald-500">{stats.sales}</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <Home className="h-6 w-6" />
              </div>
            </div>
          </Card>
        </div>

        {/* ── Main Properties Feed ─────────────────────────────────────── */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border/40">
            <div>
              <h2 className="text-lg sm:text-xl font-black">My Active Listings</h2>
              <p className="text-xs text-muted-foreground">
                Synchronized in real-time. Changes and new uploads appear immediately.
              </p>
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 bg-muted/60 p-1 rounded-xl w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setFilterType('all')}
                className={`flex-1 sm:flex-initial min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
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
                className={`flex-1 sm:flex-initial min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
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
                className={`flex-1 sm:flex-initial min-h-[40px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  filterType === 'sale'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Sale ({stats.sales})
              </button>
            </div>
          </div>

          {/* Empty State */}
          {!isFetching && displayedProperties.length === 0 && (
            <Card className="rounded-3xl border-dashed border-2 border-border/80 p-8 sm:p-12 text-center bg-card/40">
              <div className="w-16 h-16 rounded-full bg-primary/10 text-primary mx-auto flex items-center justify-center mb-4">
                <Home className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-bold mb-1">No listings found</h3>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto mb-6">
                You haven't uploaded any {filterType !== 'all' ? filterType : ''} properties yet. Upload your house photos and details to start attracting verified tenants and buyers.
              </p>
              <Button asChild className="rounded-xl h-11 px-6 font-bold bg-primary shadow-lg shadow-primary/20">
                <Link href="/upload">
                  <PlusCircle className="h-4 w-4 mr-2" />
                  Upload First Listing
                </Link>
              </Button>
            </Card>
          )}

          {/* Properties Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {displayedProperties.map((property) => {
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
                  className="rounded-3xl border-border/60 overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 flex flex-col group bg-card"
                >
                  {/* Image Container */}
                  <div className="relative aspect-[16/10] w-full bg-muted overflow-hidden">
                    <img
                      src={imageSrc}
                      alt={property.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                    <div className="absolute top-3 left-3 flex gap-1.5 flex-wrap">
                      <Badge
                        className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                          property.listingType === 'rental'
                            ? 'bg-blue-600 text-white'
                            : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {property.listingType === 'rental' ? 'For Rent' : 'For Sale'}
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

                  {/* Card Content */}
                  <CardContent className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <h4 className="font-bold text-base line-clamp-1 group-hover:text-primary transition-colors">
                        {property.title}
                      </h4>

                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground line-clamp-1">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span>{property.addressString || property.location?.toString() || 'Andhra Pradesh'}</span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground/80 pt-1">
                        <Calendar className="h-3 w-3 shrink-0" />
                        <span>
                          Listed {property.createdAt ? new Date(property.createdAt).toLocaleDateString() : 'Recently'}
                        </span>
                      </div>
                    </div>

                    {/* Actions Toolbar */}
                    <div className="flex items-center gap-2 pt-3 border-t border-border/40">
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="flex-1 rounded-xl min-h-[44px] text-xs font-bold gap-1.5"
                      >
                        <Link href={`/properties/${property.id}`} target="_blank">
                          <ExternalLink className="h-3.5 w-3.5" />
                          View Live
                        </Link>
                      </Button>

                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setPropertyToDelete(property)}
                        className="rounded-xl min-h-[44px] px-4 text-xs font-bold gap-1.5 bg-rose-500/10 text-rose-600 hover:bg-rose-500 hover:text-white border border-rose-500/20"
                        title="Delete listing and storage image"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

      </div>

      {/* ── Deletion Confirmation Dialog ─────────────────────────────── */}
      <Dialog open={Boolean(propertyToDelete)} onOpenChange={(open) => !open && setPropertyToDelete(null)}>
        <DialogContent className="w-[calc(100vw-1.5rem)] rounded-3xl max-w-md p-5 sm:p-6">
          <DialogHeader>
            <div className="w-12 h-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mb-3">
              <AlertCircle className="h-6 w-6" />
            </div>
            <DialogTitle className="text-xl font-black">Delete Property Listing?</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground pt-1 leading-relaxed">
              Are you sure you want to delete <span className="font-bold text-foreground">"{propertyToDelete?.title}"</span>?
              This will permanently remove the property from the database and delete all uploaded images from Supabase Storage.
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
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  Confirm Delete
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
