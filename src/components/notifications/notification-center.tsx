'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Bell,
  TrendingDown,
  Gift,
  Sparkles,
  MapPin,
  CheckCheck,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Zap,
  Tag,
  Settings
} from 'lucide-react';
import { useNotifications, AppNotification } from '@/hooks/use-notifications';
import { cn } from '@/lib/utils';

export function NotificationCenter() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<'all' | 'price_down' | 'addon_offer'>('all');
  
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    hasPushPermission,
    requestPushPermission,
  } = useNotifications();

  const filtered = notifications.filter((n) => {
    if (activeCategory === 'all') return true;
    if (activeCategory === 'price_down') return n.type === 'price_down' || n.type === 'exclusive_deal';
    if (activeCategory === 'addon_offer') return n.type === 'addon_offer';
    return true;
  });

  const handleNotificationClick = (item: AppNotification) => {
    markAsRead(item.id);
    setOpen(false);
    if (item.propertyId) {
      router.push(`/properties/${item.propertyId}`);
    }
  };

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    // When the user visits notifications at once, immediately mark all as read so the red dot clears
    if (isOpen && unreadCount > 0) {
      markAllAsRead({ silent: true });
    }
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="View notifications and price drop alerts"
          className="relative h-9 w-9 sm:h-10 sm:w-10 rounded-full hover:bg-primary/10 hover:text-primary transition-all group shrink-0"
          title="Price Drops & Add-on Alerts"
        >
          <Bell className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground group-hover:text-primary transition-colors" />
          
          {/* Unread Red Dot / Badge above the bell icon with subtle pulse */}
          {unreadCount > 0 && (
            <span 
              className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-rose-500 text-[9px] font-black text-white shadow-md shadow-rose-500/40 ring-2 ring-background animate-in zoom-in-75 duration-200"
              aria-label={`${unreadCount} unread alerts`}
            >
              <span className="absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-60 animate-ping" />
              <span className="relative z-10">{unreadCount}</span>
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[calc(100vw-1.5rem)] sm:w-[24rem] p-0 rounded-3xl bg-card border border-border shadow-2xl z-[9999] overflow-hidden"
      >
        {/* Header */}
        <div className="p-4 pb-3 border-b border-border/50 flex items-center justify-between bg-muted/30">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-xl bg-primary/15 text-primary">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-foreground">
                Price Drops & Add-ons
              </h3>
              <p className="text-[10px] text-muted-foreground">
                Personalized alerts for your area
              </p>
            </div>
          </div>

          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={() => markAllAsRead()}
              className="text-[10px] font-bold text-primary hover:underline inline-flex items-center gap-1"
            >
              <CheckCheck className="h-3 w-3" /> Mark all read
            </button>
          ) : (
            <span className="text-[10px] font-semibold text-muted-foreground inline-flex items-center gap-1">
              <CheckCheck className="h-3 w-3 text-emerald-500" /> All caught up
            </span>
          )}
        </div>

        {/* Filter Pills */}
        <div className="px-3 pt-2.5 pb-1 flex gap-1.5 border-b border-border/30 bg-card">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={cn(
              "px-3 py-1 rounded-full text-[10px] font-bold uppercase transition-colors",
              activeCategory === 'all'
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted"
            )}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveCategory('price_down')}
            className={cn(
              "px-3 py-1 rounded-full text-[10px] font-bold uppercase transition-colors inline-flex items-center gap-1",
              activeCategory === 'price_down'
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted"
            )}
          >
            <TrendingDown className="h-3 w-3" /> Price Drops
          </button>
          <button
            type="button"
            onClick={() => setActiveCategory('addon_offer')}
            className={cn(
              "px-3 py-1 rounded-full text-[10px] font-bold uppercase transition-colors inline-flex items-center gap-1",
              activeCategory === 'addon_offer'
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted"
            )}
          >
            <Gift className="h-3 w-3" /> Add-ons
          </button>
        </div>

        {/* Notification Cards List */}
        <div className="max-h-[380px] overflow-y-auto divide-y divide-border/40 overscroll-contain">
          {filtered.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground">
                <Tag className="h-5 w-5" />
              </div>
              <p className="text-xs font-bold text-foreground">No alerts in this category</p>
              <p className="text-[11px] text-muted-foreground">
                Check back soon for new exclusive price drops and add-on promotions.
              </p>
            </div>
          ) : (
            filtered.map((item) => (
              <div
                key={item.id}
                onClick={() => handleNotificationClick(item)}
                className={cn(
                  "p-3.5 hover:bg-muted/50 cursor-pointer transition-colors relative flex gap-3 text-left group",
                  !item.read ? "bg-primary/5" : "bg-card"
                )}
              >
                {/* Left Type Icon */}
                <div className="shrink-0 pt-0.5">
                  <div
                    className={cn(
                      "w-8 h-8 rounded-xl flex items-center justify-center shadow-sm",
                      item.type === 'price_down' || item.type === 'exclusive_deal'
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                        : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                    )}
                  >
                    {item.type === 'price_down' || item.type === 'exclusive_deal' ? (
                      <TrendingDown className="h-4 w-4" />
                    ) : (
                      <Gift className="h-4 w-4" />
                    )}
                  </div>
                </div>

                {/* Right Content */}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={cn(
                        "text-[9px] font-black uppercase px-2 py-0.5 rounded-full tracking-wider border",
                        item.type === 'price_down' || item.type === 'exclusive_deal'
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                          : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                      )}
                    >
                      {item.badge}
                    </span>
                    <span className="text-[9px] font-medium text-muted-foreground">
                      {item.timestamp}
                    </span>
                  </div>

                  <h4 className="text-xs font-bold text-foreground leading-snug group-hover:text-primary transition-colors line-clamp-1">
                    {item.title}
                  </h4>

                  <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                    {item.message}
                  </p>

                  {/* Price Strikethrough & New Price Comparison */}
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-[10px] text-muted-foreground line-through font-semibold">
                      {item.originalPrice}
                    </span>
                    <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                      {item.discountedPrice}
                    </span>
                    <span className="text-[9px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                      {item.savingsText}
                    </span>
                  </div>

                  {/* Add-on Perk Box */}
                  {item.addonPerk && (
                    <div className="p-2 rounded-xl bg-muted/70 border border-border/50 flex items-center justify-between gap-1 text-[10px]">
                      <span className="font-bold text-foreground flex items-center gap-1 truncate">
                        <Gift className="h-3 w-3 text-amber-500 shrink-0" />
                        <span className="truncate">{item.addonPerk}</span>
                      </span>
                      {item.addonValue && (
                        <span className="text-[9px] font-extrabold text-amber-600 dark:text-amber-400 shrink-0">
                          {item.addonValue}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Location & CTA hint */}
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-0.5">
                    <span className="flex items-center gap-1 truncate max-w-[70%]">
                      <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                      <span className="truncate">{item.location}</span>
                    </span>
                    <span className="text-primary font-bold inline-flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                      View Deal <ChevronRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>

                {/* Unread Indicator Dot */}
                {!item.read && (
                  <span className="absolute top-3.5 right-3 h-2 w-2 rounded-full bg-primary" />
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-muted/30 border-t border-border/50 flex items-center justify-between px-4">
          <Link
            href="/rent"
            onClick={() => setOpen(false)}
            className="text-[10px] font-black uppercase tracking-wider text-primary hover:underline inline-flex items-center gap-1"
          >
            Explore Deals <ChevronRight className="h-3 w-3" />
          </Link>
          <Link
            href="/profile?tab=settings"
            onClick={() => setOpen(false)}
            className="text-[10px] font-bold text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors"
            title="Notification & Device Settings"
          >
            <Settings className="h-3 w-3" />
            Alerts Settings
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
