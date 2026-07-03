'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Logo } from '@/components/common/logo';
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
      toast({ variant: 'destructive', title: 'Error', description: 'Auth system loading...' });
      return;
    }
    setIsPhoneLoading(true);
    try {
      const result = await signInWithPhoneNumber(auth, data.phone, recaptchaVerifier.current);
      setConfirmationResult(result);
      setAuthMethod('entercode');
      toast({ title: 'Code Sent', description: `A verification code has been sent to ${data.phone}.` });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Failed to send OTP', description: error.message });
    } finally {
      setIsPhoneLoading(false);
    }
  };
  
  const onCodeSubmit = async (data: CodeFormValues) => {
    if (!confirmationResult) return;
    setIsPhoneLoading(true);
    try {
      await confirmationResult.confirm(data.code);
      toast({ title: 'Signed In!', description: 'Welcome back.' });
      router.push('/');
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Failed', description: 'Invalid code.' });
    } finally {
      setIsPhoneLoading(false);
    }
  };
  
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md shadow-2xl rounded-[2.5rem] overflow-hidden border-border/50">
        <CardHeader className="text-center pb-8 pt-10">
          <div className="mb-6 flex justify-center"><Logo /></div>
          <CardTitle className="font-headline text-3xl uppercase tracking-tighter">Welcome Back</CardTitle>
          <CardDescription>Enter your details to access your Houses Hub account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {authMethod === 'email' && (
            <Form {...emailForm}>
              <form onSubmit={emailForm.handleSubmit(onEmailSubmit)} className="space-y-4">
                <FormField
                  control={emailForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] uppercase font-bold tracking-widest ml-1">Email</FormLabel>
                      <FormControl><Input placeholder="name@example.com" className="rounded-xl h-12" {...field} /></FormControl>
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
                        <FormLabel className="text-[10px] uppercase font-bold tracking-widest ml-1">Password</FormLabel>
                        <Link href="#" className="text-[10px] uppercase font-bold text-primary hover:underline">Forgot?</Link>
                      </div>
                      <FormControl><Input type="password" placeholder="••••••••" className="rounded-xl h-12" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full h-12 rounded-xl font-bold uppercase tracking-widest text-xs" disabled={isLoading}>
                  {isLoading && <Loader className="mr-2 h-4 w-4 animate-spin" />}
                  Sign In
                </Button>
              </form>
            </Form>
          )}

          {authMethod === 'phone' && (
            <Form {...phoneForm}>
              <form onSubmit={phoneForm.handleSubmit(onPhoneSubmit)} className="space-y-4">
                <FormField
                  control={phoneForm.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] uppercase font-bold tracking-widest ml-1">Phone Number</FormLabel>
                      <FormControl><Input type="tel" placeholder="+91 98765 43210" className="rounded-xl h-12" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full h-12 rounded-xl font-bold uppercase tracking-widest text-xs" disabled={isPhoneLoading}>
                  {isPhoneLoading && <Loader className="mr-2 h-4 w-4 animate-spin" />}
                  Send OTP
                </Button>
              </form>
            </Form>
          )}

          {authMethod === 'entercode' && (
            <Form {...codeForm}>
              <form onSubmit={codeForm.handleSubmit(onCodeSubmit)} className="space-y-4">
                <FormField
                  control={codeForm.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] uppercase font-bold tracking-widest ml-1">Verification Code</FormLabel>
                      <FormControl><Input placeholder="123456" className="rounded-xl h-12" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full h-12 rounded-xl font-bold uppercase tracking-widest text-xs" disabled={isPhoneLoading}>
                  {isPhoneLoading && <Loader className="mr-2 h-4 w-4 animate-spin" />}
                  Verify & Sign In
                </Button>
                <Button variant="link" type="button" className="w-full text-xs" onClick={() => setAuthMethod('phone')}>Change Phone Number</Button>
              </form>
            </Form>
          )}

          <div className="relative">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
            <div className="relative flex justify-center text-[10px] uppercase font-black"><span className="bg-card px-3 text-muted-foreground tracking-widest">Or Securely Join With</span></div>
          </div>
          
          <div className="grid grid-cols-1 gap-3">
            <Button variant="outline" type="button" className="w-full h-12 rounded-xl" onClick={handleGoogleSignIn} disabled={isGoogleLoading}>
              {isGoogleLoading ? <Loader className="mr-2 h-4 w-4 animate-spin" /> : null}
              Google Account
            </Button>
            <Button variant="outline" type="button" className="w-full h-12 rounded-xl" onClick={() => setAuthMethod(authMethod === 'email' ? 'phone' : 'email')}>
              {authMethod === 'email' ? 'Phone Number' : 'Email Address'}
            </Button>
          </div>
          
          <div className="mt-8 text-center text-xs text-muted-foreground font-medium uppercase tracking-wider">
            New here? <Link href="/signup" className="font-black text-primary hover:underline">Create Account</Link>
          </div>
        </CardContent>
      </Card>
      <div id="recaptcha-container"></div>
    </div>
  );
}
