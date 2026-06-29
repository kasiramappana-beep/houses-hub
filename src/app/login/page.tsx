'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Logo } from '@/components/logo';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/firebase';
import {
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
} from 'firebase/auth';
import { useState, useEffect, useRef } from 'react';
import { Loader } from 'lucide-react';

const loginSchema = z.object({
  email: z.string().email({ message: 'Please enter a valid email.' }),
  password: z.string().min(1, 'Password is required.'),
});

const phoneSchema = z.object({
  phone: z.string().regex(/^\+91[6-9]\d{9}$/, 'Enter +91 followed by your 10-digit number.'),
});

const codeSchema = z.object({
  code: z.string().min(6, 'Verification code must be 6 digits.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type PhoneFormValues = z.infer<typeof phoneSchema>;
type CodeFormValues = z.infer<typeof codeSchema>;

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isPhoneLoading, setIsPhoneLoading] = useState(false);
  const [authMethod, setAuthMethod] = useState<'email' | 'phone' | 'entercode'>('email');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const recaptchaVerifier = useRef<RecaptchaVerifier | null>(null);

  const auth = useAuth();
  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    if (auth && !recaptchaVerifier.current) {
      try {
        recaptchaVerifier.current = new RecaptchaVerifier(auth, 'recaptcha-container', {
          size: 'invisible',
          callback: () => {
            // reCAPTCHA solved
          }
        });
      } catch (error) {
        console.error("reCAPTCHA initialization failed:", error);
      }
    }
    
    return () => {
      if (recaptchaVerifier.current) {
        recaptchaVerifier.current.clear();
        recaptchaVerifier.current = null;
      }
    };
  }, [auth]);


  const emailForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const phoneForm = useForm<PhoneFormValues>({
    resolver: zodResolver(phoneSchema),
    defaultValues: { phone: '+91' },
  });

  const codeForm = useForm<CodeFormValues>({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: '' },
  });

  const onEmailSubmit = async (data: LoginFormValues) => {
    setIsLoading(true);
    try {
      if (!auth) throw new Error('Firebase Auth not available');
      await signInWithEmailAndPassword(auth, data.email, data.password);
      toast({ title: 'Signed In!', description: 'Welcome back to Houses Hub.' });
      router.push('/');
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Sign In Failed',
        description: error.message || 'Invalid credentials. Please try again.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!auth) return;
    setIsGoogleLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      toast({ title: 'Signed in with Google!', description: 'Welcome back to Houses Hub.' });
      router.push('/');
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Google Sign-In Failed',
        description: error.message || 'Could not sign in with Google. Please try again.',
      });
    } finally {
      setIsGoogleLoading(false);
    }
  };
  
  const onPhoneSubmit = async (data: PhoneFormValues) => {
    if (!auth || !recaptchaVerifier.current) {
      toast({
        variant: 'destructive',
        title: 'Initialization Error',
        description: 'Authentication system is still loading. Please refresh.',
      });
      return;
    }
    
    setIsPhoneLoading(true);
    try {
      const verifier = recaptchaVerifier.current;
      const result = await signInWithPhoneNumber(auth, data.phone, verifier);
      setConfirmationResult(result);
      setAuthMethod('entercode');
      toast({ title: 'Verification Code Sent', description: `A code has been sent to ${data.phone}.` });
    } catch (error: any) {
      console.error("Phone Auth Error:", error);
      if (error.code === "auth/operation-not-allowed") {
        toast({
          title: "Action Required",
          description: "Phone Auth is not enabled in Firebase Console.",
          variant: "destructive",
        });
      } else if (error.code === "auth/unauthorized-domain") {
        toast({
          title: "Domain Not Authorized",
          description: "This domain must be added to Authorized Domains in Firebase.",
          variant: "destructive",
        });
      } else {
        toast({
          variant: 'destructive',
          title: 'Failed to send OTP',
          description: error.message || 'Please check the number and try again.',
        });
      }
    } finally {
      setIsPhoneLoading(false);
    }
  };
  
  const onCodeSubmit = async (data: CodeFormValues) => {
    if (!confirmationResult) return;
    setIsPhoneLoading(true);
    try {
      await confirmationResult.confirm(data.code);
      toast({ title: 'Signed In!', description: 'Welcome back to Houses Hub.' });
      router.push('/');
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Verification Failed',
        description: 'The code is invalid. Please check and try again.',
      });
    } finally {
      setIsPhoneLoading(false);
    }
  };
  
  return (
    <div className="flex min-h-[calc(100vh-theme(spacing.14))] items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center">
          <div className="mb-4 flex justify-center"><Logo /></div>
          <CardTitle className="font-headline text-2xl">Welcome Back!</CardTitle>
        </CardHeader>
        <CardContent>
          {authMethod === 'email' && (
            <Form {...emailForm}>
              <form onSubmit={emailForm.handleSubmit(onEmailSubmit)} className="space-y-4">
                <CardDescription>Sign in to continue to your account.</CardDescription>
                <FormField
                  control={emailForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl><Input placeholder="m@example.com" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={emailForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel>Password</FormLabel>
                        <Link href="#" className="text-sm text-primary hover:underline">
                          Forgot password?
                        </Link>
                      </div>
                      <FormControl><Input type="password" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading && <Loader className="mr-2 h-4 w-4 animate-spin" />}
                  Sign In
                </Button>
              </form>
            </Form>
          )}

          {authMethod === 'phone' && (
            <Form {...phoneForm}>
              <form onSubmit={phoneForm.handleSubmit(onPhoneSubmit)} className="space-y-4">
                 <CardDescription>Enter your phone number to receive a verification code via SMS.</CardDescription>
                <FormField
                  control={phoneForm.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl>
                        <Input type="tel" placeholder="+91 98765 43210" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={isPhoneLoading}>
                  {isPhoneLoading && <Loader className="mr-2 h-4 w-4 animate-spin" />}
                  Send Code
                </Button>
              </form>
            </Form>
          )}

          {authMethod === 'entercode' && (
            <Form {...codeForm}>
              <form onSubmit={codeForm.handleSubmit(onCodeSubmit)} className="space-y-4">
                 <CardDescription>Enter the 6-digit code sent to your phone.</CardDescription>
                <FormField
                  control={codeForm.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Verification Code</FormLabel>
                      <FormControl>
                        <Input placeholder="123456" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={isPhoneLoading}>
                  {isPhoneLoading && <Loader className="mr-2 h-4 w-4 animate-spin" />}
                  Verify & Sign In
                </Button>
                <Button 
                  variant="link" 
                  type="button" 
                  className="w-full" 
                  onClick={() => setAuthMethod('phone')}
                >
                  Change Phone Number
                </Button>
              </form>
            </Form>
          )}

          <div className="relative my-4">
              <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
              <div className="relative flex justify-center text-xs uppercase"><span className="bg-card px-2 text-muted-foreground">Or</span></div>
          </div>
          <div className="grid grid-cols-1 gap-2">
              <Button variant="outline" type="button" className="w-full" onClick={handleGoogleSignIn} disabled={isGoogleLoading}>
                  {isGoogleLoading ? <Loader className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Sign In with Google
              </Button>
              <Button variant="outline" type="button" className="w-full" onClick={() => setAuthMethod(authMethod === 'email' ? 'phone' : 'email')}>
                  {authMethod === 'email' ? 'Sign In with Phone' : 'Sign In with Email'}
              </Button>
          </div>
          <div className="mt-4 text-center text-sm">
            Don&apos;t have an account?{' '}
            <Link href="/signup" className="font-semibold text-primary hover:underline">
              Sign up
            </Link>
          </div>
        </CardContent>
      </Card>
      {/* Container for invisible reCAPTCHA */}
      <div id="recaptcha-container"></div>
    </div>
  );
}
