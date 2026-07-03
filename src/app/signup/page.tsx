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

type SignupFormValues = z.infer<typeof signupSchema>;

export default function SignupPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const auth = useAuth();
  const firestore = useFirestore();
  const router = useRouter();
  const { toast } = useToast();

  const emailForm = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { fullName: '', email: '', password: '' },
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
      toast({ title: 'Welcome!', description: 'Your account has been created.' });
      router.push('/');
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message });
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
      toast({ title: 'Welcome!', description: 'Signed in with Google.' });
      router.push('/');
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: 'Google sign-up failed.' });
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md shadow-2xl rounded-[2.5rem] overflow-hidden border-border/50">
        <CardHeader className="text-center pt-10 pb-8">
          <div className="mb-6 flex justify-center"><Logo /></div>
          <CardTitle className="font-headline text-3xl uppercase tracking-tighter">Join Houses Hub</CardTitle>
          <CardDescription>Create an account to start listing or buying properties.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Form {...emailForm}>
            <form onSubmit={emailForm.handleSubmit(onEmailSubmit)} className="space-y-4">
              <FormField
                control={emailForm.control}
                name="fullName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] uppercase font-bold tracking-widest ml-1">Full Name</FormLabel>
                    <FormControl><Input placeholder="John Doe" className="rounded-xl h-12" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={emailForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] uppercase font-bold tracking-widest ml-1">Email</FormLabel>
                    <FormControl><Input type="email" placeholder="m@example.com" className="rounded-xl h-12" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={emailForm.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] uppercase font-bold tracking-widest ml-1">Password</FormLabel>
                    <FormControl><Input type="password" placeholder="••••••••" className="rounded-xl h-12" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full h-12 rounded-xl font-bold uppercase tracking-widest text-xs" disabled={isLoading}>
                {isLoading && <Loader className="mr-2 h-4 w-4 animate-spin" />}
                Create Account
              </Button>
            </form>
          </Form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
            <div className="relative flex justify-center text-[10px] uppercase font-black"><span className="bg-card px-3 text-muted-foreground tracking-widest">Or Sign Up With</span></div>
          </div>

          <Button variant="outline" type="button" className="w-full h-12 rounded-xl" onClick={handleGoogleSignUp} disabled={isGoogleLoading}>
            {isGoogleLoading ? <Loader className="mr-2 h-4 w-4 animate-spin" /> : null}
            Google Account
          </Button>

          <div className="mt-8 text-center text-xs text-muted-foreground font-medium uppercase tracking-wider">
            Already have an account? <Link href="/login" className="font-black text-primary hover:underline">Sign In</Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
