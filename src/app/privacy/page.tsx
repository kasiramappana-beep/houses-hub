import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft,
  Shield,
  Lock,
  MapPin,
  Camera,
  Bell,
  Trash2,
  FileText,
  Mail,
  CheckCircle2,
} from 'lucide-react';

export const metadata = {
  title: 'Privacy Policy | Houses Hub',
  description: 'Privacy Policy and data protection disclosure for Houses Hub web and mobile applications.',
};

export default function PrivacyPolicyPage() {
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
              <h1 className="text-xl sm:text-2xl font-black tracking-tight">Privacy Policy</h1>
              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[10px] font-bold">
                Updated Nov 2026
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">Houses Hub (Andhra Pradesh Real Estate Portal)</p>
          </div>
        </div>

        {/* ── Summary Card ─────────────────────────────────────────── */}
        <Card className="rounded-3xl border-border/60 bg-card p-6 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Shield className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold">Our Commitment to Your Privacy</h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                At Houses Hub, we are dedicated to protecting your personal data, identity credentials, and property information.
                This policy outlines how your data is collected, processed, and safeguarded when using our desktop web platform,
                mobile web view, or mobile application wrapper.
              </p>
            </div>
          </div>
        </Card>

        {/* ── Section Cards ─────────────────────────────────────────── */}
        <div className="space-y-4 text-sm leading-relaxed text-foreground/90">

          {/* Section 1 */}
          <Card className="rounded-3xl border-border/60 bg-card p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-primary font-bold text-base">
              <Lock className="h-5 w-5" />
              <h3>1. Information We Collect</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              To provide a safe and fraud-free marketplace, we collect only necessary identity and listing information:
            </p>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Account Authentication:</strong> Mobile phone number and verified email address required for registration and sign-in.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Aadhaar Number (Property Sellers):</strong> Mandatory 12-digit Aadhaar identification collected exclusively when listing a property for Sale to prevent duplicate or fraudulent land/flat sales. This data is strictly encrypted at rest and never made publicly visible.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Contact Details:</strong> Verified owner phone number and email displayed to interested tenants or buyers on property pages.</span>
              </li>
            </ul>
          </Card>

          {/* Section 2 */}
          <Card className="rounded-3xl border-border/60 bg-card p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-primary font-bold text-base">
              <MapPin className="h-5 w-5" />
              <h3>2. Geolocation & Current Location Data</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Houses Hub provides proximity-based property discovery and interactive map browsing:
            </p>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Device GPS:</strong> If you grant location permission, we access your device coordinates solely to display nearby rental and sale listings, calculate commute distances in kilometers, and zoom the interactive Leaflet map to your area.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>IP Fallback:</strong> If GPS is denied or unavailable, approximate regional location (e.g. Rajahmundry, Kakinada) is derived via IP lookup without tracking precise street-level coordinates.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Local Storage:</strong> Your location preference is saved securely on your device's browser/app storage and can be cleared at any time using the header location button.</span>
              </li>
            </ul>
          </Card>

          {/* Section 3 */}
          <Card className="rounded-3xl border-border/60 bg-card p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-primary font-bold text-base">
              <Camera className="h-5 w-5" />
              <h3>3. Property Photos & Storage Compliance</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              We uphold strict standards for uploaded media to protect users from artificial or misleading listings:
            </p>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Genuine Photo Mandate:</strong> Only authentic, well-lit photos of real properties are permitted. AI-generated, synthetic, excessively dark, or blurred images are automatically screened and rejected.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Under 200 KB Compression:</strong> For speed and mobile data conservation, images are compressed on your device under 200 KB prior to uploading to our public Supabase Storage bucket (<code className="text-xs bg-muted px-1.5 py-0.5 rounded">images</code>).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span><strong>Permanent Deletion:</strong> When an owner or administrator deletes a property listing, the associated image file is permanently removed from Supabase Storage.</span>
              </li>
            </ul>
          </Card>

          {/* Section 4 */}
          <Card className="rounded-3xl border-border/60 bg-card p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-primary font-bold text-base">
              <Bell className="h-5 w-5" />
              <h3>4. Notifications & User Preferences</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              We send property price drop and new deal alerts only when you explicitly opt-in:
            </p>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>Notification permission is prompted exclusively during sign-in onboarding.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>You can toggle or mute notifications at any time in your <Link href="/profile?tab=settings" className="text-primary font-semibold underline">Account Settings</Link>.</span>
              </li>
            </ul>
          </Card>

          {/* Section 5 */}
          <Card className="rounded-3xl border-border/60 bg-card p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-primary font-bold text-base">
              <Trash2 className="h-5 w-5" />
              <h3>5. Data Retention & Right to Erasure</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              You retain total ownership of your listings. You can delete individual properties directly from your <Link href="/dashboard" className="text-primary font-semibold underline">Dashboard</Link>, or contact us to delete your user profile and all associated data.
            </p>
          </Card>

          {/* Contact */}
          <Card className="rounded-3xl border-border/60 bg-card p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-primary font-bold text-base">
              <Mail className="h-5 w-5" />
              <h3>6. Grievance & Compliance Officer</h3>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              For privacy inquiries, grievance redressal, or data erasure requests, please contact:
            </p>
            <div className="text-xs sm:text-sm font-semibold space-y-1 bg-muted/40 p-4 rounded-2xl border border-border/40">
              <p>Houses Hub Compliance Officer</p>
              <p className="text-muted-foreground font-normal">Danavaipeta, Rajahmundry, Andhra Pradesh, India</p>
              <p>Email: <a href="mailto:privacy@houseshub.in" className="text-primary underline">privacy@houseshub.in</a></p>
            </div>
          </Card>

        </div>

      </div>
    </div>
  );
}
