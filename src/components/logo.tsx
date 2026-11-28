import Link from 'next/link';
import { Home } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2", className)}>
      <Home className="h-6 w-6 text-[#2563eb]" />
      <span className="font-headline text-xl font-bold">Houses Hub</span>
    </Link>
  );
}
