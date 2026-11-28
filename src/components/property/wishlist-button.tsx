'use client';

import React, { useState } from 'react';
import { Heart } from 'lucide-react';
import { useWishlist } from '@/hooks/use-wishlist';
import { cn } from '@/lib/utils';

interface WishlistButtonProps {
  propertyId: string;
  propertyTitle?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

export function WishlistButton({
  propertyId,
  propertyTitle,
  className,
  size = 'md',
  showLabel = false,
}: WishlistButtonProps) {
  const { isInWishlist, toggleWishlist } = useWishlist();
  const active = isInWishlist(propertyId);
  const [isAnimating, setIsAnimating] = useState(false);

  // Remove the heart icon from property cards and map preview cards while keeping detail-page labeled buttons intact
  if (!showLabel) {
    return null;
  }

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    setIsAnimating(true);
    await toggleWishlist(propertyId, propertyTitle);
    setTimeout(() => setIsAnimating(false), 300);
  };

  const iconSizes = {
    sm: 15,
    md: 18,
    lg: 22,
  };

  const buttonSizes = {
    sm: showLabel ? 'h-8 px-3' : 'h-8 w-8',
    md: showLabel ? 'h-9 px-3.5 sm:h-10 sm:px-4' : 'h-9 w-9 sm:h-10 sm:w-10',
    lg: showLabel ? 'h-11 px-4 sm:h-12 sm:px-5' : 'h-11 w-11 sm:h-12 sm:w-12',
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={active ? 'Remove from Wishlist' : 'Add to Wishlist'}
      title={active ? 'Remove from Wishlist' : 'Save to Wishlist'}
      className={cn(
        'group/heart relative rounded-full flex items-center justify-center transition-all duration-300 select-none cursor-pointer',
        buttonSizes[size],
        active
          ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/40 hover:bg-rose-600 hover:scale-110 border border-rose-300/40'
          : 'bg-black/50 hover:bg-black/70 text-white hover:text-rose-400 backdrop-blur-md border border-white/30 shadow-md hover:scale-110',
        isAnimating && 'scale-125 transition-transform duration-150',
        className
      )}
    >
      <Heart
        size={iconSizes[size]}
        className={cn(
          'transition-all duration-300',
          active
            ? 'fill-white text-white drop-shadow-sm'
            : 'stroke-[2.2] group-hover/heart:fill-rose-500/20 group-hover/heart:text-rose-400'
        )}
      />
      {showLabel && (
        <span className="ml-2 text-xs font-bold uppercase tracking-wider">
          {active ? 'Saved' : 'Wishlist'}
        </span>
      )}
    </button>
  );
}

