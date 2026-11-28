import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft,
  FileText,
  UserCheck,
  ShieldCheck,
  Camera,
  AlertTriangle,
  Scale,
  CheckCircle2,
  Phone,
} from 'lucide-react';

export const metadata = {
  title: 'Terms of Use | Houses Hub',
  description: 'Terms and Conditions of Use for Houses Hub property marketplace.',
};

export default function TermsOfUsePage() {
  return (
    <div className="min-h-screen bg-background/50 pb-24 md:pb-16 pt-6">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">

        {/* ── Top Bar ─────────────────────────────────────────────── */}
        <div className="flex items-center gap-3">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="rounded-full h-10 w-10 p-0 hover:bg-muted text-muted-foreground"
          >
            <Link href="/" aria-label="Back to Home">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight">Terms and Conditions</h1>
              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-[10px] font-bold">
                Platform Rules
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">Please review these terms before browsing or listing properties</p>
          </div>
        </div>

        {/* ── Summary Card ─────────────────────────────────────────── */}
        <Card className="rounded-3xl border-border/60 bg-card p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <FileText className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold">Welcome to Houses Hub</h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                By accessing Houses Hub via desktop browser, mobile browser, or application wrapper, you agree to comply with
                these Terms of Use, our Privacy Policy, and all applicable municipal and state laws in Andhra Pradesh, India.
              </p>
            </div>
          </div>
        </Card>

        {/* ── Terms Sections ───────────────────────────────────────── */}
        <div className="space-y-4 text-sm leading-relaxed text-foreground/90">

          {/* Section 1 */}
          <Card className="rounded-3xl border-border/60 bg-card p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-primary font-bold text-base">
              <UserCheck className="h-5 w-5" />
              <h3>1. User Registration & Sign-In Requirement</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              To preserve marketplace trust, anonymous and unverified property uploads are strictly prohibited:
            </p>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>All users wishing to upload, list, or manage properties must sign in using a verified mobile phone number and email address.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>You agree to provide true, accurate, current, and complete contact information.</span>
              </li>
            </ul>
          </Card>

          {/* Section 2 */}
          <Card className="rounded-3xl border-border/60 bg-card p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-primary font-bold text-base">
              <ShieldCheck className="h-5 w-5" />
              <h3>2. Listing Rules & Aadhaar Verification for Sales</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Different compliance criteria apply depending on whether you list for Rent or Sale:
            </p>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Rental Listings:</strong> Requires verified contact phone number, monthly rent in INR (₹), security deposit, and accurate layout (BHK configuration).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Sale Listings (Aadhaar Mandatory):</strong> For the protection of prospective buyers, anyone posting a property for outright sale MUST provide a valid 12-digit Aadhaar number. Listings without verified Aadhaar will be rejected.</span>
              </li>
            </ul>
          </Card>

          {/* Section 3 */}
          <Card className="rounded-3xl border-border/60 bg-card p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-primary font-bold text-base">
              <Camera className="h-5 w-5" />
              <h3>3. Genuine Property Photos & Content Authenticity</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Houses Hub enforces automated and manual moderation on all uploaded photos:
            </p>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Genuine Real House Photos Only:</strong> The photo must clearly display the actual interior, exterior, elevation, or rooms of the property being listed.</span>
              </li>
              <li className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                <span><strong>Prohibited Images:</strong> AI-generated renderings, stock photos taken from other portals, pitch-black/nighttime photos without lighting, and excessively blurred images will be blocked with an error prompt instructing the user to upload genuine photos.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>All photos are automatically optimized under 200 KB on your device before transfer to save data.</span>
              </li>
            </ul>
          </Card>

          {/* Section 4 */}
          <Card className="rounded-3xl border-border/60 bg-card p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-primary font-bold text-base">
              <Scale className="h-5 w-5" />
              <h3>4. Role of Houses Hub & Disclaimers</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Houses Hub is a technological facilitator connecting property owners, tenants, and purchasers:
            </p>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>We do not own the listed properties (unless explicitly stated) and are not a party to rental agreements, lease deeds, or sales transactions.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>Users and prospective tenants are encouraged to physically inspect properties and verify title deeds prior to exchanging funds.</span>
              </li>
            </ul>
          </Card>

          {/* Section 5 */}
          <Card className="rounded-3xl border-border/60 bg-card p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-primary font-bold text-base">
              <AlertTriangle className="h-5 w-5" />
              <h3>5. Content Moderation & Account Suspension</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Our moderation team retains full authority to remove listings and ban accounts that violate these terms, post spam, upload fraudulent images, or engage in deceptive pricing practices.
            </p>
          </Card>

        </div>

      </div>
    </div>
  );
}
