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
import { useAuth, useFirestore } from '@/firebase';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { useState, useEffect, useRef } from 'react';
import { Loader } from 'lucide-react';

const signupSchema = z.object({
  fullName: z.string().min(2, { message: 'Full name must be at least 2 characters.' }),
  email: z.string().email({ message: 'Please enter a valid email.' }),
  password: z.string().min(6, { message: 'Password must be at least 6 characters.' }),
});

const phoneSchema = z.object({
  phone: z.string().regex(/^\+91[6-9]\d{9}$/, 'Enter +91 followed by your 10-digit number.'),
});

const codeSchema = z.object({
  code: z.string().min(6, 'Verification code must be 6 digits.'),
});

type SignupFormValues = z.infer<typeof signupSchema>;
type PhoneFormValues = z.infer<typeof phoneSchema>;
type CodeFormValues = z.infer<typeof codeSchema>;

export default function SignupPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isPhoneLoading, setIsPhoneLoading] = useState(false);
  const [authMethod, setAuthMethod] = useState<'email' | 'phone' | 'entercode'>('email');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const recaptchaVerifier = useRef<RecaptchaVerifier | null>(null);

  const auth = useAuth();
  const firestore = useFirestore();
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

  const emailForm = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { fullName: '', email: '', password: '' },
  });

  const phoneForm = useForm<PhoneFormValues>({
    resolver: zodResolver(phoneSchema),
    defaultValues: { phone: '+91' },
  });

  const codeForm = useForm<CodeFormValues>({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: '' },
  });

  const createUserProfile = async (uid: string, email: string | null, name: string | null) => {
    if (!firestore) return;
    await setDoc(doc(firestore, 'users', uid), {
      id: uid,
      name: name || 'User',
      email: email || '',
      phoneNumber: '',
      role: ['buyer'],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      wishlist: []
    });
  };

  const onEmailSubmit = async (data: SignupFormValues) => {
    setIsLoading(true);
    try {
      if (!auth) throw new Error('Firebase Auth not available');
      const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);
      await createUserProfile(userCredential.user.uid, data.email, data.fullName);
      toast({ title: 'Account Created!', description: 'Welcome to Houses Hub.' });
      router.push('/');
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Uh oh! Something went wrong.',
        description: error.message || 'There was a problem with your request.',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    if (!auth) return;
    setIsGoogleLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      await createUserProfile(result.user.uid, result.user.email, result.user.displayName);
      toast({ title: 'Signed in with Google!', description: 'Welcome to Houses Hub.' });
      router.push('/');
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Google Sign-Up Failed',
        description: error.message || 'Could not sign up with Google. Please try again.',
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
        description: 'Authentication system is loading. Please try again.',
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
      console.error("Phone Signup Error:", error);
      if (error.code === "auth/operation-not-allowed") {
        toast({
          title: "Enable Phone Auth",
          description: "Please enable Phone sign-in in your Firebase Console.",
          variant: "destructive",
        });
      } else if (error.code === "auth/unauthorized-domain") {
        toast({
          title: "Domain Error",
          description: "This domain is not authorized for phone auth in Firebase.",
          variant: "destructive",
        });
      } else {
        toast({
          variant: 'destructive',
          title: 'OTP Request Failed',
          description: error.message || 'Could not send verification code.',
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
      const result = await confirmationResult.confirm(data.code);
      await createUserProfile(result.user.uid, result.user.email, result.user.displayName);
      toast({ title: 'Account Created!', description: 'Welcome to Houses Hub.' });
      router.push('/');
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Verification Failed',
        description: 'The code is invalid. Please try again.',
      });
    } finally {
      setIsPhoneLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-theme(spacing.14))] items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center">
          <div className="mb-4 flex justify-center">
            <Logo />
          </div>
          <CardTitle className="font-headline text-2xl">Create an Account</CardTitle>
          <CardDescription>
            {authMethod === 'phone'
              ? 'Sign up with your phone number.'
              : authMethod === 'entercode'
              ? 'Enter the verification code.'
              : 'Join Houses Hub to find your perfect property.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {authMethod === 'email' && (
            <Form {...emailForm}>
              <form onSubmit={emailForm.handleSubmit(onEmailSubmit)} className="space-y-4">
                <FormField
                  control={emailForm.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                        <Input placeholder="John Doe" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={emailForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="m@example.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={emailForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input type="password" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading && <Loader className="mr-2 h-4 w-4 animate-spin" />}
                  Create Account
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
                  Verify and Create Account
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
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2">
            <Button variant="outline" type="button" className="w-full" onClick={handleGoogleSignUp} disabled={isGoogleLoading}>
              {isGoogleLoading ? <Loader className="mr-2 h-4 w-4 animate-spin" /> : null}
              Sign Up with Google
            </Button>
            <Button
              variant="outline"
              type="button"
              className="w-full"
              onClick={() => setAuthMethod(authMethod === 'phone' || authMethod === 'entercode' ? 'email' : 'phone')}
            >
              {authMethod === 'phone' || authMethod === 'entercode' ? 'Sign Up with Email' : 'Sign Up with Phone'}
            </Button>
          </div>
          <div className="mt-4 text-center text-sm">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Sign in
            </Link>
          </div>
        </CardContent>
      </Card>
      <div id="recaptcha-container"></div>
    </div>
  );
}
