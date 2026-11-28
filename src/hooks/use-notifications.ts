'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { properties as mockProperties } from '@/lib/data';
import { useToast } from '@/hooks/use-toast';
import { formatIndianCurrency } from '@/lib/search-parser';

export interface AppNotification {
  id: string;
  type: 'price_down' | 'addon_offer' | 'exclusive_deal' | 'location_alert';
  title: string;
  message: string;
  propertyId: string;
  propertyTitle: string;
  location: string;
  originalPrice: string;
  discountedPrice: string;
  savingsText: string;
  addonPerk: string;
  addonValue?: string;
  listingType: 'rental' | 'sale';
  timestamp: string;
  read: boolean;
  badge: string;
}

const STORAGE_KEY = 'houses_hub_notifications_store_v1';
const READ_IDS_KEY = 'houses_hub_notifications_read_ids';

export function useNotifications() {
  const { toast } = useToast();
  const [readIds, setReadIds] = useState<string[]>([]);
  const [hasPushPermission, setHasPushPermission] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  // Read saved read IDs & permission state on client mount
  useEffect(() => {
    setMounted(true);
    if (typeof window === 'undefined') return;

    try {
      const savedRead = localStorage.getItem(READ_IDS_KEY);
      if (savedRead) {
        setReadIds(JSON.parse(savedRead));
      }
    } catch {}

    if ('Notification' in window) {
      const appPerm = localStorage.getItem('houses_hub_notifications');
      setHasPushPermission(Notification.permission === 'granted' && appPerm === 'granted');
    }

    const handleSync = () => {
      setRefreshTick((t) => t + 1);
      try {
        const savedRead = localStorage.getItem(READ_IDS_KEY);
        if (savedRead) {
          setReadIds(JSON.parse(savedRead));
        }
      } catch {}
      if ('Notification' in window) {
        const appPerm = localStorage.getItem('houses_hub_notifications');
        setHasPushPermission(Notification.permission === 'granted' && appPerm === 'granted');
      }
    };
    window.addEventListener('houses_hub_wishlist_updated', handleSync);
    window.addEventListener('houses_hub_notifications_read', handleSync);
    window.addEventListener('location_detected', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('houses_hub_wishlist_updated', handleSync);
      window.removeEventListener('houses_hub_notifications_read', handleSync);
      window.removeEventListener('location_detected', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  // Request browser push notification permission
  const requestPushPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      toast({
        title: 'Not Supported',
        description: 'Web push notifications are not supported in this browser.',
      });
      return false;
    }

    try {
      const permission = await Notification.requestPermission();
      const granted = permission === 'granted';

      if (granted) {
        localStorage.setItem('houses_hub_notifications', 'granted');
        setHasPushPermission(true);
        window.dispatchEvent(new Event('storage'));
        toast({
          title: 'Notifications Enabled 🔔',
          description: 'You will receive instant alerts for price drops & special add-ons.',
        });

        // Trigger welcome notification
        try {
          new Notification('Houses Hub: Price Alerts Active 📉', {
            body: 'You are now set up to receive direct alerts when properties drop in price or offer free add-on perks.',
            icon: '/icon.png',
          });
        } catch {}
      } else {
        localStorage.setItem('houses_hub_notifications', 'denied');
        setHasPushPermission(false);
        window.dispatchEvent(new Event('storage'));
        toast({
          title: 'Notifications Disabled',
          description: 'You can enable notifications anytime in Account Settings.',
        });
      }
      return granted;
    } catch (e) {
      console.warn('Notification permission error:', e);
      return false;
    }
  }, [toast]);

  // Disable push notifications from settings
  const disableNotifications = useCallback(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('houses_hub_notifications', 'denied');
      setHasPushPermission(false);
      window.dispatchEvent(new Event('storage'));
      toast({
        title: 'Notifications Muted 🔕',
        description: 'You will no longer receive browser alerts for price drops.',
      });
    }
  }, [toast]);

  // Generate personalized notifications based on user context (Location & Wishlist)
  const notifications = useMemo<AppNotification[]>(() => {
    if (!mounted) return [];

    // 1. Detect user context
    let userCity = 'Andhra Pradesh';
    let wishlistIds: string[] = [];

    if (typeof window !== 'undefined') {
      try {
        const cachedLoc = localStorage.getItem('detected_location') || '';
        if (cachedLoc) {
          userCity = cachedLoc.split(',')[0]?.trim() || userCity;
        }
        const savedWishlist = localStorage.getItem('houses_hub_wishlist');
        if (savedWishlist) {
          wishlistIds = JSON.parse(savedWishlist).map(String);
        }
      } catch {}
    }

    // 2. Base catalog of attractive price down & add-on deals linked to real mock properties
    const baseDeals: Array<{
      id: string;
      propertyId: string;
      type: 'price_down' | 'addon_offer' | 'exclusive_deal';
      title: string;
      message: string;
      originalPrice: string;
      discountedPrice: string;
      savingsText: string;
      addonPerk: string;
      addonValue: string;
      badge: string;
      timestamp: string;
    }> = [
      {
        id: 'deal-prop-2-price-drop',
        propertyId: 'prop-2',
        type: 'price_down',
        title: '📉 Price Drop: 3BHK Villa in Gopalapuram',
        message: 'Monthly rent reduced by ₹3,000/mo! Plus, zero brokerage and free first-month maintenance included with booking.',
        originalPrice: '₹25,000/mo',
        discountedPrice: '₹22,000/mo',
        savingsText: 'Save ₹36,000/year',
        addonPerk: 'Free 1st Month Maintenance + Zero Brokerage',
        addonValue: 'Worth ₹12,000',
        badge: '12% PRICE DROP',
        timestamp: '15m ago',
      },
      {
        id: 'deal-prop-1-modular-addon',
        propertyId: 'prop-1',
        type: 'addon_offer',
        title: '🎁 Special Add-on: 2BHK Flat in Gopalapuram',
        message: 'Limited time developer offer: Free German Modular Kitchen & 2.5kVA Solar Inverter Setup included at no extra cost!',
        originalPrice: '₹45.0 Lakhs',
        discountedPrice: '₹41.5 Lakhs',
        savingsText: 'Save ₹3.5 Lakhs',
        addonPerk: 'Free Modular Kitchen & Solar Inverter',
        addonValue: 'Worth ₹1.5 Lakhs Free',
        badge: 'EXCLUSIVE ADD-ON',
        timestamp: '1h ago',
      },
      {
        id: 'deal-prop-4-rajahmundry-perk',
        propertyId: 'prop-4',
        type: 'price_down',
        title: '📉 Rent Reduced: 2BHK Flat Near Godavari Bridge',
        message: 'Owner lowered rent to ₹13,500/mo with free high-speed fiber internet and RO water purifier installed.',
        originalPrice: '₹15,000/mo',
        discountedPrice: '₹13,500/mo',
        savingsText: 'Save ₹1,500/mo',
        addonPerk: 'Free 100Mbps Wi-Fi + RO Purifier',
        addonValue: 'Worth ₹8,000',
        badge: 'RENT DOWN',
        timestamp: '3h ago',
      },
      {
        id: 'deal-prop-3-kakinada-sale',
        propertyId: 'prop-3',
        type: 'exclusive_deal',
        title: '🔥 Price Down & Registry Add-on: Kakinada Town House',
        message: 'Price slashed by ₹4 Lakhs! Seller covers 100% of title deed legal verification & stamp documentation assistance.',
        originalPrice: '₹65.0 Lakhs',
        discountedPrice: '₹61.0 Lakhs',
        savingsText: 'Save ₹4.0 Lakhs',
        addonPerk: 'Free Legal Deed Verification & Stamp Assistance',
        addonValue: 'Worth ₹35,000',
        badge: 'MEGA PRICE DROP',
        timestamp: '5h ago',
      },
      {
        id: 'deal-prop-5-peddapuram-deposit',
        propertyId: 'prop-5',
        type: 'addon_offer',
        title: '🎁 Zero Security Deposit Move-in: Peddapuram',
        message: 'Rent with 0 Security Deposit required for the first 6 months. Free pest control and deep cleaning included.',
        originalPrice: '₹12,000/mo',
        discountedPrice: '₹10,800/mo',
        savingsText: 'Save ₹1,200/mo',
        addonPerk: 'Zero Deposit Move-in + Free Deep Cleaning',
        addonValue: 'Worth ₹15,000',
        badge: '0 DEPOSIT PERK',
        timestamp: '1d ago',
      },
    ];

    // 3. Map into full AppNotification items with real property titles & locations
    const result: AppNotification[] = baseDeals.map((deal) => {
      const prop = mockProperties.find((p) => p.id === deal.propertyId);
      const isWishlisted = wishlistIds.includes(deal.propertyId);
      const isUserArea =
        userCity &&
        prop?.location &&
        typeof prop.location === 'string' &&
        prop.location.toLowerCase().includes(userCity.toLowerCase());

      // If item is in user's wishlist or nearby city, boost title personalization
      let displayTitle = deal.title;
      let displayBadge = deal.badge;

      if (isWishlisted) {
        displayTitle = `❤️ Wishlist Price Down: ${prop?.title || 'Saved Property'}`;
        displayBadge = 'WISHLIST DROP';
      } else if (isUserArea) {
        displayTitle = `📍 Nearby Deal in ${userCity}: ${deal.title.replace(/.*?:/, '').trim()}`;
      }

      return {
        id: deal.id,
        type: deal.type,
        title: displayTitle,
        message: deal.message,
        propertyId: deal.propertyId,
        propertyTitle: prop?.title || 'Verified Property',
        location: (typeof prop?.location === 'string' ? prop.location : '') || 'Andhra Pradesh',
        originalPrice: deal.originalPrice,
        discountedPrice: deal.discountedPrice,
        savingsText: deal.savingsText,
        addonPerk: deal.addonPerk,
        addonValue: deal.addonValue,
        listingType: prop?.listingType === 'rental' ? 'rental' : 'sale',
        timestamp: deal.timestamp,
        read: readIds.includes(deal.id),
        badge: displayBadge,
      };
    });

    // Sort wishlist & nearby matches to top
    return result.sort((a, b) => {
      const aIsWish = wishlistIds.includes(a.propertyId);
      const bIsWish = wishlistIds.includes(b.propertyId);
      if (aIsWish && !bIsWish) return -1;
      if (!aIsWish && bIsWish) return 1;
      return 0;
    });
  }, [mounted, readIds, refreshTick]);

  // Mark single notification as read
  const markAsRead = useCallback((id: string) => {
    setReadIds((prev) => {
      if (prev.includes(id)) return prev;
      const updated = [...prev, id];
      try {
        localStorage.setItem(READ_IDS_KEY, JSON.stringify(updated));
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('houses_hub_notifications_read'));
        }
      } catch {}
      return updated;
    });
  }, []);

  // Mark all notifications as read (optionally silent when auto-clearing upon opening notification center)
  const markAllAsRead = useCallback((options?: { silent?: boolean } | React.SyntheticEvent | unknown) => {
    const isSilent = typeof options === 'object' && options !== null && 'silent' in options ? Boolean((options as any).silent) : false;
    const allIds = notifications.map((n) => n.id);
    setReadIds(allIds);
    try {
      localStorage.setItem(READ_IDS_KEY, JSON.stringify(allIds));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('houses_hub_notifications_read'));
      }
    } catch {}
    if (!isSilent) {
      toast({
        title: 'Notifications Cleared',
        description: 'All notifications marked as read.',
      });
    }
  }, [notifications, toast]);

  // Push notification dispatcher for real browser notifications
  const sendBrowserNotification = useCallback((deal: AppNotification) => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const appPerm = localStorage.getItem('houses_hub_notifications');
    if (appPerm !== 'granted') return; // Strict: only send if permission granted
    if (Notification.permission !== 'granted') return;

    try {
      const n = new Notification(deal.title, {
        body: `${deal.message} - ${deal.discountedPrice} (${deal.savingsText})`,
        icon: '/icon.png',
        badge: '/icon.png',
        tag: deal.id,
      });

      n.onclick = () => {
        window.focus();
        if (deal.propertyId) {
          window.location.href = `/properties/${deal.propertyId}`;
        }
      };
    } catch (e) {
      console.warn('Browser push error:', e);
    }
  }, []);

  // Dispatch a browser push notification for top deal once per session ONLY if permission was granted by user
  useEffect(() => {
    if (!mounted || notifications.length === 0) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const appPerm = localStorage.getItem('houses_hub_notifications');
    if (appPerm !== 'granted') return; // Do not notify unless granted by user
    if (Notification.permission !== 'granted') return;

    try {
      const sessionKey = 'houses_hub_notif_pushed_session_v1';
      if (!sessionStorage.getItem(sessionKey)) {
        const topDeal = notifications[0];
        if (topDeal) {
          // Delay by 2.5s for seamless post-load experience
          const timer = setTimeout(() => {
            sendBrowserNotification(topDeal);
            sessionStorage.setItem(sessionKey, 'true');
          }, 2500);
          return () => clearTimeout(timer);
        }
      }
    } catch {}
  }, [mounted, notifications, sendBrowserNotification]);

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  return {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    hasPushPermission,
    requestPushPermission,
    disableNotifications,
    sendBrowserNotification,
  };
}
