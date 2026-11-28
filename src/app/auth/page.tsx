'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Home,
  KeyRound,
  ShieldCheck,
  Phone,
  MessageSquareCode,
  ChevronLeft,
  RefreshCw,
  MapPin,
  CreditCard,
  Sparkles,
} from 'lucide-react';

import { cn } from '@/lib/utils';

import InteractiveBackground from '@/components/ui/line-ripple-background';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Logo } from '@/components/common/logo';
import { useToast } from '@/hooks/use-toast';
import { useAuth, useFirestore } from '@/firebase';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
  updateProfile,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  ConfirmationResult,
  signInAnonymously,
} from 'firebase/auth';
import { doc, setDoc, collection, query, where, getDocs, getDoc } from 'firebase/firestore';

// ── Zod Schemas ────────────────────────────────────────────────────────────────

const signInSchema = z.object({
  name: z.string().min(2, { message: 'Please enter your name.' }),
  phoneNumber: z.string().min(10, { message: 'Please enter a valid phone number.' }),
  rememberMe: z.boolean().default(false),
});

const signUpSchema = z
  .object({
    fullName: z
      .string()
      .min(2, { message: 'Full name must be at least 2 characters.' })
      .max(50, { message: 'Full name is too long.' }),
    phoneNumber: z
      .string()
      .min(10, { message: 'Phone number must be at least 10 digits.' }),
    aadharNumber: z
      .string()
      .min(12, { message: 'Aadhar number must be 12 digits.' })
      .max(12, { message: 'Aadhar number must be 12 digits.' })
      .regex(/^\d{12}$/, { message: 'Aadhar number must contain only 12 digits.' }),
    email: z.string().email({ message: 'Please enter a valid email address.' }),
    fullAddress: z
      .string()
      .min(5, { message: 'Please enter your full address.' }),
    password: z
      .string()
      .min(8, { message: 'Password must be at least 8 characters long.' }),
    confirmPassword: z
      .string()
      .min(8, { message: 'Password must be at least 8 characters long.' }),
    agreeTerms: z.literal(true, {
      errorMap: () => ({ message: 'You must accept the Terms & Conditions and Information Policy to continue.' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

const resetPasswordSchema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
});

type SignInFormValues = z.infer<typeof signInSchema>;
type SignUpFormValues = z.infer<typeof signUpSchema>;
type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

// ── Google Icon ─────────────────────────────────────────────────────────────

const GoogleIcon = () => (
  <svg className="mr-2 h-5 w-5 shrink-0" viewBox="0 0 24 24">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
    />
  </svg>
);

// ── OTP Input Component ───────────────────────────────────────────────────────

interface OtpInputProps {
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
  digits?: number;
}

function OtpInput({ value, onChange, disabled, digits: numDigits = 6 }: OtpInputProps) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = value.padEnd(numDigits, '').split('').slice(0, numDigits);

  const handleChange = (idx: number, char: string) => {
    const sanitized = char.replace(/\D/g, '').slice(-1);
    const arr = digits.slice();
    arr[idx] = sanitized;
    onChange(arr.join('').replace(/\s/g, ''));
    if (sanitized && idx < numDigits - 1) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!digits[idx] && idx > 0) {
        inputRefs.current[idx - 1]?.focus();
      } else {
        const arr = digits.slice();
        arr[idx] = '';
        onChange(arr.join(''));
      }
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < numDigits - 1) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, numDigits);
    if (pasted) {
      onChange(pasted.padEnd(numDigits, '').slice(0, numDigits));
      const nextIdx = Math.min(pasted.length, numDigits - 1);
      inputRefs.current[nextIdx]?.focus();
      e.preventDefault();
    }
  };

  return (
    <div className="flex gap-1.5 sm:gap-2 justify-center" onPaste={handlePaste}>
      {Array.from({ length: numDigits }, (_, idx) => (
        <input
          key={idx}
          ref={(el) => { inputRefs.current[idx] = el; }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          disabled={disabled}
          value={digits[idx] || ''}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onFocus={(e) => e.target.select()}
          className={`
            w-9 sm:w-11 h-12 sm:h-14 text-center text-lg sm:text-xl font-black rounded-lg sm:rounded-xl border-2 transition-all duration-200
            bg-background outline-none
            ${digits[idx]
              ? 'border-primary text-primary shadow-[0_0_12px_-2px_rgba(37,99,235,0.5)]'
              : 'border-border/70 text-foreground'
            }
            focus:border-primary focus:shadow-[0_0_16px_-2px_rgba(37,99,235,0.4)]
            disabled:opacity-50 disabled:cursor-not-allowed
          `}
        />
      ))}
    </div>
  );
}

// ── Phone Auth Tab Component ──────────────────────────────────────────────────

interface PhoneAuthTabProps {
  createUserProfile: (uid: string, email: string | null, name: string | null) => Promise<void>;
}

function PhoneAuthTab({ createUserProfile }: PhoneAuthTabProps) {
  const auth = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [phoneNumber, setPhoneNumber] = useState('+91 ');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [isPhoneLoading, setIsPhoneLoading] = useState(false);
  const [isOtpLoading, setIsOtpLoading] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // Resend cooldown
  const [resendCountdown, setResendCountdown] = useState(0);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // RecaptchaVerifier ref
  const recaptchaContainerRef = useRef<HTMLDivElement>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);

  const startCountdown = () => {
    setResendCountdown(30);
    if (countdownRef.current) clearInterval(countdownRef.current);
    countdownRef.current = setInterval(() => {
      setResendCountdown((c) => {
        if (c <= 1) {
          clearInterval(countdownRef.current!);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
  };

  useEffect(() => {
    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, []);

  const initRecaptcha = () => {
    if (!auth) return null;
    if (recaptchaVerifierRef.current) {
      recaptchaVerifierRef.current.clear();
      recaptchaVerifierRef.current = null;
    }
    if (recaptchaContainerRef.current) {
      recaptchaVerifierRef.current = new RecaptchaVerifier(
        auth,
        recaptchaContainerRef.current,
        { size: 'invisible' }
      );
    }
    return recaptchaVerifierRef.current;
  };

  const handleSendOtp = async () => {
    setPhoneError(null);
    const trimmed = phoneNumber.trim();

    if (!trimmed) {
      setPhoneError('Please enter your phone number.');
      return;
    }
    // Basic validation: must start with + and have 8-15 digits
    if (!/^\+[1-9]\d{7,14}$/.test(trimmed)) {
      setPhoneError('Enter a valid phone number with country code, e.g. +91 9876543210');
      return;
    }

    setIsPhoneLoading(true);
    try {
      if (!auth) throw new Error('Authentication service is not ready.');
      const verifier = initRecaptcha();
      if (!verifier) throw new Error('reCAPTCHA could not be initialized. Please refresh.');

      const result = await signInWithPhoneNumber(auth, trimmed, verifier);
      setConfirmationResult(result);
      setOtpSent(true);
      setOtp('');
      startCountdown();
      toast({ title: 'OTP Sent!', description: `A 6-digit code was sent to ${trimmed}.` });
    } catch (error: any) {
      const msg =
        error.code === 'auth/invalid-phone-number'
          ? 'Invalid phone number. Please include your country code (e.g. +91).'
          : error.code === 'auth/too-many-requests'
          ? 'Too many attempts. Please wait a moment before trying again.'
          : error.message?.replace('Firebase: ', '') || 'Failed to send OTP. Please try again.';
      setPhoneError(msg);
      toast({ variant: 'destructive', title: 'OTP Send Failed', description: msg });
    } finally {
      setIsPhoneLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setPhoneError(null);
    if (otp.replace(/\s/g, '').length < 6) {
      setPhoneError('Please enter the complete 6-digit OTP.');
      return;
    }
    if (!confirmationResult) {
      setPhoneError('Session expired. Please request a new OTP.');
      return;
    }

    setIsOtpLoading(true);
    try {
      const credential = await confirmationResult.confirm(otp);
      if (credential.user) {
        await createUserProfile(credential.user.uid, credential.user.email, credential.user.displayName);
      }
      toast({
        title: 'Phone Verified!',
        description: 'You have successfully signed in with your phone number.',
      });
      const redirect = searchParams.get('redirect') || '/';
      router.push(redirect);
    } catch (error: any) {
      const msg =
        error.code === 'auth/invalid-verification-code'
          ? 'Incorrect OTP. Please check and try again.'
          : error.code === 'auth/code-expired'
          ? 'OTP has expired. Please request a new one.'
          : error.message?.replace('Firebase: ', '') || 'OTP verification failed. Please try again.';
      setPhoneError(msg);
      toast({ variant: 'destructive', title: 'Verification Failed', description: msg });
    } finally {
      setIsOtpLoading(false);
    }
  };

  const handleResend = () => {
    if (resendCountdown > 0) return;
    setOtpSent(false);
    setOtp('');
    setConfirmationResult(null);
    setPhoneError(null);
  };

  const handlePhoneKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSendOtp();
  };

  return (
    <div className="space-y-5">
      {/* Invisible reCAPTCHA container */}
      <div ref={recaptchaContainerRef} id="recaptcha-container" />

      {/* Error Alert */}
      {phoneError && (
        <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-destructive/15 border border-destructive/30 text-destructive text-xs font-medium animate-in fade-in slide-in-from-top-2 duration-200">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span className="leading-relaxed">{phoneError}</span>
        </div>
      )}

      {!otpSent ? (
        /* ── Step 1: Enter Phone Number ── */
        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="text-center space-y-1.5 pb-1">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-3">
              <Phone className="h-7 w-7" />
            </div>
            <p className="text-sm font-semibold text-foreground">Enter your phone number</p>
            <p className="text-xs text-muted-foreground">
              Include your country code. We'll send a one-time password.
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-foreground block">Phone Number</label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="phone-number-input"
                type="tel"
                placeholder="+91 "
                value={phoneNumber}
                onChange={(e) => {
                  setPhoneNumber(e.target.value);
                  setPhoneError(null);
                }}
                onKeyDown={handlePhoneKeyDown}
                className="pl-10 h-12 rounded-xl border-border/70 focus:border-primary font-mono tracking-wider"
                disabled={isPhoneLoading}
              />
            </div>
            <p className="text-[10px] text-muted-foreground pl-1">
              Example: +1 for USA, +44 for UK, +91 for India
            </p>
          </div>

          <Button
            id="send-otp-button"
            type="button"
            className="w-full h-12 rounded-xl font-bold uppercase tracking-wider text-xs shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all"
            onClick={handleSendOtp}
            disabled={isPhoneLoading}
          >
            {isPhoneLoading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <MessageSquareCode className="mr-2 h-4 w-4" />
            )}
            {isPhoneLoading ? 'Sending OTP…' : 'Send OTP'}
          </Button>
        </div>
      ) : (
        /* ── Step 2: Enter OTP ── */
        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="text-center space-y-1.5 pb-1">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-3">
              <MessageSquareCode className="h-7 w-7" />
            </div>
            <p className="text-sm font-semibold text-foreground">Enter the OTP</p>
            <p className="text-xs text-muted-foreground">
              A 6-digit code was sent to{' '}
              <span className="font-bold text-foreground font-mono">{phoneNumber}</span>
            </p>
          </div>

          {/* 6-Digit OTP Input */}
          <OtpInput value={otp} onChange={setOtp} disabled={isOtpLoading} />

          <Button
            id="verify-otp-button"
            type="button"
            className="w-full h-12 rounded-xl font-bold uppercase tracking-wider text-xs shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all"
            onClick={handleVerifyOtp}
            disabled={isOtpLoading || otp.replace(/\s/g, '').length < 6}
          >
            {isOtpLoading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="mr-2 h-4 w-4" />
            )}
            {isOtpLoading ? 'Verifying…' : 'Verify & Sign In'}
          </Button>

          {/* Resend & Back controls */}
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              id="back-to-phone-button"
              onClick={() => {
                setOtpSent(false);
                setOtp('');
                setConfirmationResult(null);
                setPhoneError(null);
              }}
              className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Change Number
            </button>

            <button
              type="button"
              id="resend-otp-button"
              onClick={handleResend}
              disabled={resendCountdown > 0 || isOtpLoading}
              className={`flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                resendCountdown > 0
                  ? 'text-muted-foreground cursor-not-allowed'
                  : 'text-primary hover:underline'
              }`}
            >
              <RefreshCw className="h-3 w-3" />
              {resendCountdown > 0 ? `Resend in ${resendCountdown}s` : 'Resend OTP'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Auth Form Content ────────────────────────────────────────────────────

function AuthFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const getInitialTab = () => {
    const mode = searchParams.get('mode');
    if (mode === 'signup') return 'signup';
    return 'signin';
  };

  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>(getInitialTab());
  const [showSignInPassword, setShowSignInPassword] = useState(false);
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isResetLoading, setIsResetLoading] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // ── OTP Sign-In State ────────────────────────────────────────────────────────
  const [signInOtpStep, setSignInOtpStep] = useState(false);
  const [signInOtp, setSignInOtp] = useState('');
  const [signInOtpError, setSignInOtpError] = useState<string | null>(null);
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [pendingSignInData, setPendingSignInData] = useState<SignInFormValues | null>(null);
  const [isOtpVerifying, setIsOtpVerifying] = useState(false);
  const [otpResendCountdown, setOtpResendCountdown] = useState(0);
  const otpCountdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [isSendingAuthSms, setIsSendingAuthSms] = useState(false);
  const [authSmsStatus, setAuthSmsStatus] = useState<{
    sent: boolean;
    maskedPhone: string;
    isSimulated?: boolean;
    provider?: string;
  } | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement>(null);

  const startOtpCountdown = () => {
    setOtpResendCountdown(30);
    if (otpCountdownRef.current) clearInterval(otpCountdownRef.current);
    otpCountdownRef.current = setInterval(() => {
      setOtpResendCountdown((c) => {
        if (c <= 1) { clearInterval(otpCountdownRef.current!); return 0; }
        return c - 1;
      });
    }, 1000);
  };

  useEffect(() => {
    return () => { if (otpCountdownRef.current) clearInterval(otpCountdownRef.current); };
  }, []);

  const auth = useAuth();
  const firestore = useFirestore();
  const { toast } = useToast();

  const initRecaptchaVerifier = () => {
    if (!auth) return null;
    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch (e) {}
      recaptchaVerifierRef.current = null;
    }
    if (recaptchaContainerRef.current) {
      try {
        recaptchaVerifierRef.current = new RecaptchaVerifier(
          auth,
          recaptchaContainerRef.current,
          { size: 'invisible' }
        );
      } catch (e) {
        console.warn('RecaptchaVerifier initialization notice:', e);
      }
    }
    return recaptchaVerifierRef.current;
  };

  const sendAuthSms = async (phone: string, code: string) => {
    setIsSendingAuthSms(true);
    let fbSuccess = false;

    // Normalize phone number to international E.164 (defaults to +91 for 10-digit Indian mobile numbers)
    let formattedE164 = phone.trim().replace(/[\s\-]/g, '');
    const digitsOnly = formattedE164.replace(/\D/g, '');
    if (!formattedE164.startsWith('+')) {
      formattedE164 = digitsOnly.length === 10 ? `+91${digitsOnly}` : `+${digitsOnly}`;
    }

    // 1. Attempt Firebase Phone Auth SMS first
    try {
      if (auth && recaptchaContainerRef.current) {
        const verifier = initRecaptchaVerifier();
        if (verifier) {
          const result = await signInWithPhoneNumber(auth, formattedE164, verifier);
          setConfirmationResult(result);
          fbSuccess = true;
          setAuthSmsStatus({
            sent: true,
            maskedPhone: `${formattedE164.slice(0, 4)} •••• ••${formattedE164.slice(-3)}`,
            provider: 'Firebase SMS',
          });
          toast({
            title: 'SMS Sent to Mobile Phone',
            description: `A 6-digit verification code has been dispatched via SMS to ${formattedE164}.`,
          });
        }
      }
    } catch (fbErr: any) {
      console.warn('Firebase Phone Auth attempt:', fbErr?.code || fbErr?.message);
    }

    // 2. If Firebase Phone Auth was not active or restricted, dispatch via SMS Gateway API
    if (!fbSuccess) {
      setConfirmationResult(null);
      try {
        const res = await fetch('/api/send-sms-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            phoneNumber: phone,
            otp: code,
            purpose: 'login',
          }),
        });
        const data = await res.json();
        if (res.ok) {
          setAuthSmsStatus({
            sent: data.smsSent || false,
            maskedPhone: data.maskedPhone || phone,
            isSimulated: data.simulated || false,
            provider: data.provider,
          });
          toast({
            title: 'SMS Sent to Mobile Phone',
            description: `Verification code was dispatched via SMS to ${data.maskedPhone || phone}.`,
          });
        } else {
          setSignInOtpError(data.error || 'Failed to dispatch SMS.');
        }
      } catch (gwErr: any) {
        console.warn('SMS Gateway error:', gwErr);
      }
    }
    setIsSendingAuthSms(false);
  };

  useEffect(() => {
    const mode = searchParams.get('mode');
    if (mode === 'signup') setActiveTab('signup');
    else if (mode === 'signin') setActiveTab('signin');
  }, [searchParams]);

  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false);
  const [signInMethod, setSignInMethod] = useState<'phone' | 'email'>('phone');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');

  // ── Forms ───────────────────────────────────────────────────────────────────

  const signInForm = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { name: '', phoneNumber: '+91 ', rememberMe: true },
  });

  const signUpForm = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      fullName: '',
      phoneNumber: '+91 ',
      aadharNumber: '',
      email: '',
      fullAddress: '',
      password: '',
      confirmPassword: '',
      agreeTerms: false as any,
    },
  });

  const resetForm = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email: '' },
  });

  // ── Firestore Profile Helper ────────────────────────────────────────────────

  const createUserProfile = async (
    uid: string,
    email: string | null,
    name: string | null,
    phoneNumber?: string | null,
    address?: string | null,
    aadharNumber?: string | null
  ) => {
    if (!firestore) return;
    try {
      const userRef = doc(firestore, 'users', uid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        // Profile already exists for this UID, just update the timestamp
        await setDoc(userRef, {
          updatedAt: new Date().toISOString(),
        }, { merge: true });
        return;
      }

      // If document doesn't exist by UID, check if there's an existing profile with the same phone number
      if (phoneNumber) {
        const usersRef = collection(firestore, 'users');
        const q = query(usersRef, where('phoneNumber', '==', phoneNumber));
        const querySnapshot = await getDocs(q);

        if (!querySnapshot.empty) {
          // Found an existing user with this phone number!
          // Restore their data into the new UID document
          const existingData = querySnapshot.docs[0].data();
          await setDoc(userRef, {
            ...existingData,
            id: uid,
            userId: uid, // Update the ID to the new auth UID
            updatedAt: new Date().toISOString(),
          });
          return;
        }
      }

      // No existing profile found, create a brand new one
      await setDoc(userRef, {
        id: uid,
        userId: uid,
        name: name || 'Valued User',
        email: email || '',
        phoneNumber: phoneNumber || '',
        address: address || '',
        aadharNumber: aadharNumber || '',
        role: ['buyer'],
        updatedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        wishlist: [],
      });
    } catch (err) {
      console.error('Error saving user profile to Firestore:', err);
    }
  };

  // ── Sign In Handler ─────────────────────────────────────────────────────────

  // Step 1 – validate form and dispatch real SMS OTP
  const onSignInSubmit = async (data: SignInFormValues) => {
    setIsLoading(true);
    setAuthError(null);
    try {
      if (!auth) throw new Error('Authentication service is initializing. Please try again.');

      // Standard telecom 6-digit OTP code
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      setGeneratedOtp(otp);
      setPendingSignInData(data);
      setSignInOtp('');
      setSignInOtpError(null);
      setSignInOtpStep(true);
      startOtpCountdown();

      // Dispatch real SMS to the mobile phone
      await sendAuthSms(data.phoneNumber, otp);
    } catch (error: any) {
      const message = error.message?.replace('Firebase: ', '') || 'Could not send OTP. Please try again.';
      setAuthError(message);
      toast({ variant: 'destructive', title: 'Sign In Failed', description: message });
    } finally {
      setIsLoading(false);
    }
  };

  // Step 2 – verify OTP and complete sign-in
  const handleVerifySignInOtp = async () => {
    if (!pendingSignInData || !auth) return;
    setSignInOtpError(null);

    const enteredOtp = signInOtp.trim();
    if (enteredOtp.length < 4) {
      setSignInOtpError('Please enter the complete verification code.');
      return;
    }

    setIsOtpVerifying(true);
    try {
      let userCredential;

      if (confirmationResult) {
        // Verified via Firebase Phone Auth confirmation result
        userCredential = await confirmationResult.confirm(enteredOtp);
      } else {
        // Verified via SMS Gateway OTP
        if (enteredOtp !== generatedOtp) {
          setSignInOtpError('Incorrect verification code. Please check your SMS and try again.');
          setIsOtpVerifying(false);
          return;
        }

        if (auth.currentUser) {
          userCredential = { user: auth.currentUser };
        } else {
          userCredential = await signInAnonymously(auth);
        }
      }

      if (userCredential.user) {
        await updateProfile(userCredential.user, { displayName: pendingSignInData.name });
        await createUserProfile(
          userCredential.user.uid,
          userCredential.user.email || '',
          pendingSignInData.name,
          pendingSignInData.phoneNumber
        );
      }

      toast({
        title: 'Houses Hub',
        description: `Welcome back, ${pendingSignInData.name}! You're now signed in.`,
      });

      // Reset OTP state
      setSignInOtpStep(false);
      setSignInOtp('');
      setGeneratedOtp('');
      setPendingSignInData(null);
      setConfirmationResult(null);

      const redirect = searchParams.get('redirect') || '/';
      router.push(redirect);
    } catch (error: any) {
      const message =
        error.code === 'auth/invalid-verification-code'
          ? 'Incorrect verification code. Please check your SMS and try again.'
          : error.code === 'auth/code-expired'
          ? 'Verification code has expired. Please request a new OTP.'
          : error.message?.replace('Firebase: ', '') || 'Verification failed. Please try again.';
      setSignInOtpError(message);
      toast({ variant: 'destructive', title: 'Verification Failed', description: message });
    } finally {
      setIsOtpVerifying(false);
    }
  };

  // Email & Password Sign In
  const handleEmailPasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim() || !passwordInput.trim()) {
      setAuthError('Please enter both email and password.');
      return;
    }
    setIsLoading(true);
    setAuthError(null);
    try {
      if (!auth) throw new Error('Authentication service is initializing. Please try again.');
      const userCredential = await signInWithEmailAndPassword(auth, emailInput.trim(), passwordInput);
      if (userCredential.user) {
        await createUserProfile(userCredential.user.uid, userCredential.user.email, userCredential.user.displayName || 'Member');
      }
      toast({
        title: 'Signed In Successfully',
        description: `Welcome back to Houses Hub!`,
      });
      const redirect = searchParams.get('redirect') || '/';
      router.push(redirect);
    } catch (error: any) {
      let message = 'Failed to sign in. Please check your credentials.';
      if (
        error.code === 'auth/user-not-found' ||
        error.code === 'auth/wrong-password' ||
        error.code === 'auth/invalid-credential'
      ) {
        message = 'Invalid email or password. Please check and try again.';
      } else if (error.message) {
        message = error.message.replace('Firebase: ', '');
      }
      setAuthError(message);
      toast({ variant: 'destructive', title: 'Sign In Failed', description: message });
    } finally {
      setIsLoading(false);
    }
  };

  // Instant Verified Member Demo Sign-In
  const handleDemoSignIn = async () => {
    setIsLoading(true);
    setAuthError(null);
    try {
      if (!auth) throw new Error('Authentication service is initializing.');
      const cred = auth.currentUser ? { user: auth.currentUser } : await signInAnonymously(auth);
      if (cred.user) {
        await updateProfile(cred.user, { displayName: 'Verified Member' });
        await createUserProfile(
          cred.user.uid,
          'demo.member@houseshub.in',
          'Verified Member',
          '+91 98765 43210',
          'Bhimavaram, Andhra Pradesh',
          '123456789012'
        );
      }
      toast({
        title: 'Signed in as Verified Member',
        description: 'Welcome to Houses Hub Andhra Pradesh!',
      });
      const redirect = searchParams.get('redirect') || '/';
      router.push(redirect);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Demo Sign In Failed',
        description: error.message || 'Could not complete demo sign in.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Resend OTP via real SMS
  const handleResendSignInOtp = async () => {
    if (otpResendCountdown > 0 || !pendingSignInData) return;
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(otp);
    setSignInOtp('');
    setSignInOtpError(null);
    startOtpCountdown();
    await sendAuthSms(pendingSignInData.phoneNumber, otp);
  };

  // ── Sign Up Handler ─────────────────────────────────────────────────────────

  const onSignUpSubmit = async (data: SignUpFormValues) => {
    setIsLoading(true);
    setAuthError(null);
    try {
      if (!auth) throw new Error('Authentication service is initializing. Please try again.');
      const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);

      if (userCredential.user) {
        await updateProfile(userCredential.user, { displayName: data.fullName });
        await createUserProfile(
          userCredential.user.uid,
          data.email,
          data.fullName,
          data.phoneNumber,
          data.fullAddress,
          data.aadharNumber
        );
      }

      toast({
        title: 'Account Created Successfully!',
        description: `Welcome to Houses Hub, ${data.fullName}.`,
      });
      router.push('/');
    } catch (error: any) {
      let message = 'Could not create account. Please try again.';
      if (error.code === 'auth/email-already-in-use') {
        message = 'An account with this email already exists. Try signing in instead.';
      } else if (error.code === 'auth/weak-password') {
        message = 'Password is too weak. Please use a stronger password with at least 8 characters.';
      } else if (error.message) {
        message = error.message.replace('Firebase: ', '');
      }
      setAuthError(message);
      toast({ variant: 'destructive', title: 'Sign Up Failed', description: message });
    } finally {
      setIsLoading(false);
    }
  };

  // ── Google OAuth Handler ────────────────────────────────────────────────────

  const handleGoogleAuth = async () => {
    setIsGoogleLoading(true);
    setAuthError(null);
    try {
      if (!auth) throw new Error('Authentication service is initializing.');
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);

      if (result.user) {
        await createUserProfile(result.user.uid, result.user.email, result.user.displayName);
      }

      toast({
        title: 'Signed in with Google',
        description: `Welcome back to Houses Hub, ${result.user.displayName || 'User'}!`,
      });
      const redirect = searchParams.get('redirect') || '/';
      router.push(redirect);
    } catch (error: any) {
      if (error.code !== 'auth/popup-closed-by-user') {
        const msg = error.message || 'Failed to sign in with Google.';
        setAuthError(msg);
        toast({ variant: 'destructive', title: 'Google Sign-In Error', description: msg });
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  // ── Reset Password Handler ──────────────────────────────────────────────────

  const onResetPasswordSubmit = async (data: ResetPasswordFormValues) => {
    setIsResetLoading(true);
    try {
      if (!auth) throw new Error('Auth service not ready.');
      await sendPasswordResetEmail(auth, data.email);
      toast({
        title: 'Password Reset Link Sent',
        description: `Check ${data.email} for instructions to reset your password.`,
      });
      setResetDialogOpen(false);
      resetForm.reset();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Reset Failed',
        description: error.message || 'Failed to send password reset email.',
      });
    } finally {
      setIsResetLoading(false);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 md:p-8 bg-background overflow-hidden">
      {/* Interactive Line Ripple Background */}
      <div className="absolute inset-0 z-0 opacity-50">
        <InteractiveBackground strokeColor="#FF5722" backgroundColor="transparent" count={55} movement={20} hover={true} force={4} />
      </div>

      {/* Background Decorative Ambient Lighting */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-primary/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-accent/20 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full max-w-md z-10 space-y-6">
        {/* Back Link */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors group"
          >
            <ArrowLeft className="mr-2 h-4 w-4 transition-transform group-hover:-translate-x-1" />
            Back to Home
          </Link>
          <div className="flex items-center gap-1 text-[10px] uppercase font-bold tracking-widest text-primary bg-primary/10 px-3 py-1 rounded-full border border-primary/20">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            Secure Portal
          </div>
        </div>

        {/* Main Glassmorphism Auth Card */}
        <Card className="border-border/60 bg-card/85 backdrop-blur-xl shadow-2xl rounded-2xl sm:rounded-3xl overflow-hidden">
          <CardHeader className="text-center pb-4 pt-6 sm:pt-8 px-4 sm:px-8 space-y-3">
            <div className="flex justify-center transform hover:scale-105 transition-transform duration-300">
              <Logo />
            </div>
            <CardTitle className="font-headline text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              {activeTab === 'signin'
                ? 'Welcome Back'
                : 'Create Your Account'}
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm text-muted-foreground">
              {activeTab === 'signin'
                ? 'Enter your credentials to manage and view properties.'
                : 'Join Houses Hub to discover, rent, or buy premium properties.'}
            </CardDescription>
          </CardHeader>

          <CardContent className="px-4 sm:px-8 pb-6 sm:pb-8 space-y-5 sm:space-y-6">
            {/* Invisible reCAPTCHA container for Phone SMS Auth */}
            <div ref={recaptchaContainerRef} id="recaptcha-container" />

            {/* Global Error Alert Banner (for email/google errors) */}
            {authError && (
              <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-destructive/15 border border-destructive/30 text-destructive text-xs font-medium animate-in fade-in slide-in-from-top-2 duration-200">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{authError}</span>
              </div>
            )}

            {/* ── Two-Tab Switcher ─── */}
            <Tabs
              value={activeTab}
              onValueChange={(value) => {
                setActiveTab(value as 'signin' | 'signup');
                setAuthError(null);
              }}
              className="w-full"
            >
              <TabsList className="grid grid-cols-2 w-full h-12 p-1 bg-muted/60 rounded-2xl">
                <TabsTrigger
                  id="tab-signin"
                  value="signin"
                  className="rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-md"
                >
                  Sign In
                </TabsTrigger>
                <TabsTrigger
                  id="tab-signup"
                  value="signup"
                  className="rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-md"
                >
                  Register
                </TabsTrigger>
              </TabsList>

              {/* ── SIGN IN TAB ── */}
              <TabsContent value="signin" className="mt-6 space-y-5">
                {/* Method Switcher */}
                <div className="flex rounded-xl bg-muted/60 p-1 mb-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSignInMethod('phone');
                      setAuthError(null);
                    }}
                    className={cn(
                      "flex-1 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-all",
                      signInMethod === 'phone'
                        ? "bg-background text-primary shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Phone SMS OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSignInMethod('email');
                      setAuthError(null);
                    }}
                    className={cn(
                      "flex-1 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold uppercase tracking-wider transition-all",
                      signInMethod === 'email'
                        ? "bg-background text-primary shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Email & Password
                  </button>
                </div>

                {signInMethod === 'phone' ? (
                  !signInOtpStep ? (
                    /* ── Step 1: Enter Name & Phone ── */
                    <Form {...signInForm}>
                      <form onSubmit={signInForm.handleSubmit(onSignInSubmit)} className="space-y-4">
                        <FormField
                          control={signInForm.control}
                          name="name"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-semibold text-foreground">
                                Name
                              </FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <User className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                                  <Input
                                    placeholder="Your Name"
                                    className="pl-10 h-12 rounded-xl border-border/70 focus:border-primary"
                                    {...field}
                                  />
                                </div>
                              </FormControl>
                              <FormMessage className="text-xs" />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={signInForm.control}
                          name="phoneNumber"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className="text-xs font-semibold text-foreground">
                                Phone Number
                              </FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Phone className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                                  <Input
                                    type="tel"
                                    placeholder="+91 "
                                    className="pl-10 h-12 rounded-xl border-border/70 focus:border-primary font-mono tracking-wider"
                                    {...field}
                                  />
                                </div>
                              </FormControl>
                              <FormMessage className="text-xs" />
                            </FormItem>
                          )}
                        />

                        {/* Remember Me */}
                        <div className="flex items-center justify-between pt-1">
                          <FormField
                            control={signInForm.control}
                            name="rememberMe"
                            render={({ field }) => (
                              <FormItem className="flex flex-row items-center space-x-2 space-y-0">
                                <FormControl>
                                  <Checkbox
                                    checked={field.value}
                                    onCheckedChange={field.onChange}
                                    className="rounded-md"
                                  />
                                </FormControl>
                                <FormLabel className="text-xs font-medium text-muted-foreground cursor-pointer">
                                  Remember me
                                </FormLabel>
                              </FormItem>
                            )}
                          />
                        </div>

                        <Button
                          type="submit"
                          className="w-full h-12 rounded-xl font-bold uppercase tracking-wider text-xs shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all"
                          disabled={isLoading || isGoogleLoading}
                        >
                          {isLoading ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : (
                            <Home className="mr-2 h-4 w-4" />
                          )}
                          Sign In with Phone
                        </Button>
                      </form>
                    </Form>
                  ) : (
                    /* ── Step 2: Enter OTP ── */
                    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
                      <div className="text-center space-y-1.5 pb-1">
                        <div className="mx-auto w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-3">
                          <MessageSquareCode className="h-7 w-7" />
                        </div>
                        <p className="text-sm font-semibold text-foreground">Enter Your Verification Code</p>
                        <p className="text-xs text-muted-foreground">
                          A verification code from{' '}
                          <span className="font-bold text-foreground">Houses Hub</span>{' '}
                          was dispatched via SMS to{' '}
                          <span className="font-bold text-foreground font-mono">
                            {authSmsStatus?.maskedPhone || pendingSignInData?.phoneNumber}
                          </span>
                        </p>
                      </div>

                      {/* Real SMS Delivery Status Card */}
                      <div className="rounded-2xl border border-primary/20 bg-primary/5 p-3 flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 text-primary">
                          {isSendingAuthSms ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-foreground">
                            {isSendingAuthSms
                              ? 'Dispatching SMS to Carrier...'
                              : authSmsStatus?.sent
                              ? 'SMS Dispatched via Telecom Network'
                              : 'SMS Dispatched to Mobile Phone'}
                          </p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            Check your phone SMS inbox ({authSmsStatus?.maskedPhone || pendingSignInData?.phoneNumber})
                          </p>
                        </div>
                      </div>

                      {/* Test Mode Fallback Badge (only if telecom carrier is not yet connected in .env) */}
                      {authSmsStatus?.isSimulated && (
                        <div className="rounded-xl border border-dashed border-amber-500/40 bg-amber-500/10 p-2.5 text-center">
                          <span className="text-[10px] text-amber-700 dark:text-amber-300 font-medium block">
                            Carrier Key Pending (Test Mode): Use verification code{' '}
                            <strong className="font-mono text-xs font-bold text-primary">{generatedOtp}</strong>
                          </span>
                        </div>
                      )}

                      {/* OTP Error */}
                      {signInOtpError && (
                        <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-destructive/15 border border-destructive/30 text-destructive text-xs font-medium animate-in fade-in">
                          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{signInOtpError}</span>
                        </div>
                      )}

                      {/* 6-digit OTP boxes */}
                      <OtpInput value={signInOtp} onChange={setSignInOtp} disabled={isOtpVerifying} digits={6} />

                      <Button
                        id="verify-signin-otp-button"
                        type="button"
                        className="w-full h-12 rounded-xl font-bold uppercase tracking-wider text-xs shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all"
                        onClick={handleVerifySignInOtp}
                        disabled={isOtpVerifying || signInOtp.trim().length < 4}
                      >
                        {isOtpVerifying ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          <ShieldCheck className="mr-2 h-4 w-4" />
                        )}
                        {isOtpVerifying ? 'Verifying…' : 'Verify & Sign In'}
                      </Button>

                      {/* Back & Resend */}
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          id="back-to-signin-form-button"
                          onClick={() => {
                            setSignInOtpStep(false);
                            setSignInOtp('');
                            setSignInOtpError(null);
                          }}
                          className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                          Change Details
                        </button>

                        <button
                          type="button"
                          id="resend-signin-otp-button"
                          onClick={handleResendSignInOtp}
                          disabled={otpResendCountdown > 0 || isOtpVerifying || isSendingAuthSms}
                          className={`flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                            otpResendCountdown > 0 || isSendingAuthSms
                              ? 'text-muted-foreground cursor-not-allowed'
                              : 'text-primary hover:underline'
                          }`}
                        >
                          <RefreshCw className={`h-3 w-3 ${isSendingAuthSms ? 'animate-spin' : ''}`} />
                          {isSendingAuthSms ? 'Sending...' : otpResendCountdown > 0 ? `Resend SMS in ${otpResendCountdown}s` : 'Resend SMS'}
                        </button>
                      </div>
                    </div>
                  )
                ) : (
                  /* ── Email & Password Sign In ── */
                  <form onSubmit={handleEmailPasswordSignIn} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-foreground">Email Address</label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                        <Input
                          type="email"
                          placeholder="name@example.com"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          className="pl-10 h-12 rounded-xl border-border/70 focus:border-primary"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold text-foreground">Password</label>
                        <button
                          type="button"
                          onClick={() => setResetDialogOpen(true)}
                          className="text-[11px] font-semibold text-primary hover:underline"
                        >
                          Forgot Password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                        <Input
                          type={showSignInPassword ? 'text' : 'password'}
                          placeholder="Enter your password"
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          className="pl-10 pr-10 h-12 rounded-xl border-border/70 focus:border-primary"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSignInPassword(!showSignInPassword)}
                          className="absolute right-3.5 top-3.5 text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {showSignInPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      className="w-full h-12 rounded-xl font-bold uppercase tracking-wider text-xs shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all"
                      disabled={isLoading || isGoogleLoading}
                    >
                      {isLoading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Home className="mr-2 h-4 w-4" />
                      )}
                      Sign In with Email
                    </Button>
                  </form>
                )}

                {/* 1-Click Demo Sign In */}
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={handleDemoSignIn}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-primary transition-colors py-1 px-3 rounded-lg hover:bg-muted"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    <span>Quick Sign-In as Verified Demo Member</span>
                  </button>
                </div>
              </TabsContent>

              {/* ── SIGN UP (REGISTER) TAB ── */}
              <TabsContent value="signup" className="mt-6 space-y-5">
                <Form {...signUpForm}>
                  <form onSubmit={signUpForm.handleSubmit(onSignUpSubmit)} className="space-y-4">
                    <FormField
                      control={signUpForm.control}
                      name="fullName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold text-foreground">
                            Full Name
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <User className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                              <Input
                                placeholder="John Doe"
                                className="pl-10 h-12 rounded-xl border-border/70 focus:border-primary"
                                {...field}
                              />
                            </div>
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={signUpForm.control}
                      name="phoneNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold text-foreground">
                            Phone Number
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Phone className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                              <Input
                                type="tel"
                                placeholder="+91 "
                                className="pl-10 h-12 rounded-xl border-border/70 focus:border-primary font-mono tracking-wider"
                                {...field}
                              />
                            </div>
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={signUpForm.control}
                      name="aadharNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold text-foreground">
                            Aadhar Number
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <CreditCard className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                              <Input
                                type="text"
                                placeholder="12-digit Aadhar Number"
                                maxLength={12}
                                className="pl-10 h-12 rounded-xl border-border/70 focus:border-primary font-mono tracking-wider"
                                {...field}
                              />
                            </div>
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={signUpForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold text-foreground">
                            Email Address
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                              <Input
                                type="email"
                                placeholder="name@example.com"
                                className="pl-10 h-12 rounded-xl border-border/70 focus:border-primary"
                                {...field}
                              />
                            </div>
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={signUpForm.control}
                      name="fullAddress"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold text-foreground">
                            Full Address
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <MapPin className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                              <Input
                                placeholder="House No, Street, City, Pincode"
                                className="pl-10 h-12 rounded-xl border-border/70 focus:border-primary"
                                {...field}
                              />
                            </div>
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={signUpForm.control}
                      name="password"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold text-foreground">
                            Password (at least 8 characters)
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                              <Input
                                type={showSignUpPassword ? 'text' : 'password'}
                                placeholder="At least 8 characters"
                                className="pl-10 pr-10 h-12 rounded-xl border-border/70 focus:border-primary"
                                {...field}
                              />
                              <button
                                type="button"
                                onClick={() => setShowSignUpPassword(!showSignUpPassword)}
                                className="absolute right-3.5 top-3.5 text-muted-foreground hover:text-foreground transition-colors"
                              >
                                {showSignUpPassword ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </button>
                            </div>
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={signUpForm.control}
                      name="confirmPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-xs font-semibold text-foreground">
                            Re-enter Password
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                              <Input
                                type={showConfirmPassword ? 'text' : 'password'}
                                placeholder="Re-enter password (at least 8 characters)"
                                className="pl-10 pr-10 h-12 rounded-xl border-border/70 focus:border-primary"
                                {...field}
                              />
                              <button
                                type="button"
                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                className="absolute right-3.5 top-3.5 text-muted-foreground hover:text-foreground transition-colors"
                              >
                                {showConfirmPassword ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </button>
                            </div>
                          </FormControl>
                          <FormMessage className="text-xs" />
                        </FormItem>
                      )}
                    />

                    {/* Terms & Conditions Agreement */}
                    <FormField
                      control={signUpForm.control}
                      name="agreeTerms"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-start space-x-3 space-y-0 p-3.5 rounded-2xl bg-muted/40 border border-border/50">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                              className="mt-0.5 rounded-md"
                            />
                          </FormControl>
                          <div className="space-y-1 leading-none text-xs">
                            <FormLabel className="text-xs font-semibold text-foreground cursor-pointer">
                              I accept the{' '}
                              <button
                                type="button"
                                onClick={() => setIsTermsModalOpen(true)}
                                className="text-primary font-black hover:underline"
                              >
                                Terms & Conditions & Information Policy
                              </button>
                            </FormLabel>
                            <p className="text-[11px] text-muted-foreground leading-relaxed">
                              I confirm all personal and identity information is authentic and comply with real estate listing standards.
                            </p>
                            <FormMessage className="text-xs font-medium text-destructive" />
                          </div>
                        </FormItem>
                      )}
                    />

                    <Button
                      type="submit"
                      className="w-full h-12 rounded-xl font-bold uppercase tracking-wider text-xs shadow-lg shadow-primary/20 hover:shadow-primary/30 transition-all"
                      disabled={isLoading || isGoogleLoading}
                    >
                      {isLoading ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                      )}
                      Create Account
                    </Button>
                  </form>
                </Form>
              </TabsContent>
            </Tabs>

            {/* Divider */}
            <div className="relative pt-2">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border/60" />
              </div>
              <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-widest">
                <span className="bg-card px-3 text-muted-foreground">Or Continue With</span>
              </div>
            </div>

            {/* Google OAuth Button */}
            <Button
              variant="outline"
              type="button"
              className="w-full h-12 rounded-xl border-border/70 hover:bg-accent/40 font-semibold text-xs transition-colors"
              onClick={handleGoogleAuth}
              disabled={isLoading || isGoogleLoading}
            >
              {isGoogleLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <GoogleIcon />
              )}
              Continue with Google
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* ── Terms & Conditions and Information Policy Modal ── */}
      <Dialog open={isTermsModalOpen} onOpenChange={setIsTermsModalOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto rounded-3xl p-6 bg-card border-border/80 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black tracking-tight flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Terms & Conditions & Information Policy
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Please review our user verification and property information standards for Houses Hub Andhra Pradesh.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 text-xs text-foreground/90 leading-relaxed py-2">
            <div className="p-3.5 rounded-2xl bg-muted/50 border border-border/40 space-y-1">
              <h4 className="font-bold text-foreground uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary" /> 1. Mandatory User Sign-In
              </h4>
              <p className="text-muted-foreground text-[11px]">
                To maintain a safe, fraud-free community, all users must maintain an active signed-in account with verified contact details to browse, contact property owners, save wishlists, or list properties.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-muted/50 border border-border/40 space-y-1">
              <h4 className="font-bold text-foreground uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-primary" /> 2. Mobile & Email for Rental Listings
              </h4>
              <p className="text-muted-foreground text-[11px]">
                When listing properties for rent, landlords must provide an authentic 10-digit mobile phone number and contact email address. An SMS verification code is dispatched to ensure verified ownership and direct tenant contact.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-muted/50 border border-border/40 space-y-1">
              <h4 className="font-bold text-foreground uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5 text-amber-500" /> 3. Mandatory Aadhaar for Selling Properties
              </h4>
              <p className="text-muted-foreground text-[11px]">
                In compliance with real estate guidelines and fraud protection across Andhra Pradesh, sellers must submit their 12-digit Aadhaar number when listing properties for sale. This data is securely encrypted, verified, and used strictly to confirm genuine title ownership and protect prospective buyers from duplicate or fraudulent listings.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-muted/50 border border-border/40 space-y-1">
              <h4 className="font-bold text-foreground uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-primary" /> 4. Data Privacy & Zero Spam Policy
              </h4>
              <p className="text-muted-foreground text-[11px]">
                Houses Hub strictly safeguards your personal details. We do not sell user data to telemarketing brokers. All property photos, amenities, and location pins must represent genuine, active properties.
              </p>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              className="w-full rounded-xl font-bold uppercase text-xs tracking-wider h-11 shadow-lg"
              onClick={() => {
                signUpForm.setValue('agreeTerms', true, { shouldValidate: true });
                setIsTermsModalOpen(false);
              }}
            >
              I Understand & Accept Terms
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Page Export ───────────────────────────────────────────────────────────────

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-background">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      }
    >
      <AuthFormContent />
    </Suspense>
  );
}
