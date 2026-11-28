import Link from 'next/link';
import { Home } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-1.5 sm:gap-2 min-w-0 shrink", className)}>
      <Home className="h-5 w-5 sm:h-6 sm:w-6 text-[#2563eb] shrink-0" />
      <span className="font-headline text-base sm:text-xl font-bold truncate">Houses Hub</span>
    </Link>
  );
}
