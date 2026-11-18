import { useSignIn } from '@clerk/expo';
import { router } from 'expo-router';
import { useState } from 'react';

import { CodeStep } from '@/components/auth/code-step';
import { finishSignIn, needsEmailSecondFactor } from '@/components/auth/finish';
import { GoogleButton } from '@/components/auth/google-button';
import { useFormAction } from '@/components/auth/use-form-action';
import { Button } from '@/components/button';
import { Divider, EmailField, FooterText, FormError, FormScreen, PasswordField, TextLink } from '@/components/form';
import { clerkErrorMessage } from '@/lib/clerk-errors';

/**
 * Sign in with email + password (like web), Continue with Google, or an
 * emailed code. The code option stays because accounts created with Google
 * have no password, and Clerk still allows email codes for sign-in.
 *
 * On a phone Clerk hasn't seen before, a correct password isn't enough:
 * Device Trust emails a code to confirm it's really the user ('trust' mode).
 */
export default function SignInScreen() {
  const { signIn } = useSignIn();
  const { loading, error, setError, run } = useFormAction();
  const [mode, setMode] = useState<'password' | 'code' | 'trust'>('password');
  const [codeSent, setCodeSent] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const signInWithPassword = () =>
    run(async () => {
      const result = await signIn.password({ emailAddress: email.trim(), password });
      return result.error ? clerkErrorMessage(result.error) : afterFirstFactor();
    });

  // Password (or code) accepted. A new device still needs the emailed code
  // before Clerk will finish; otherwise activate the session now.
  async function afterFirstFactor(): Promise<string | null> {
    if (!needsEmailSecondFactor(signIn)) return finishSignIn(signIn);
    const sent = await signIn.mfa.sendEmailCode();
    if (sent.error) return clerkErrorMessage(sent.error);
    setMode('trust');
    return null;
  }

  const resendTrustCode = () =>
    run(async () => {
      const sent = await signIn.mfa.sendEmailCode();
      return sent.error ? clerkErrorMessage(sent.error) : null;
    });

  const verifyTrustCode = (code: string) =>
    run(async () => {
      const verified = await signIn.mfa.verifyEmailCode({ code });
      return verified.error ? clerkErrorMessage(verified.error) : finishSignIn(signIn);
    });

  const sendCode = () =>
    run(async () => {
      const created = await signIn.create({ identifier: email.trim() });
      if (created.error) return clerkErrorMessage(created.error);
      const sent = await signIn.emailCode.sendCode();
      if (sent.error) return clerkErrorMessage(sent.error);
      setCodeSent(true);
      return null;
    });

  const verifyCode = (code: string) =>
    run(async () => {
      const verified = await signIn.emailCode.verifyCode({ code });
      // Device Trust only applies to passwords, but be ready if Clerk asks anyway.
      return verified.error ? clerkErrorMessage(verified.error) : afterFirstFactor();
    });

  function switchMode(next: 'password' | 'code') {
    setError(null);
    setCodeSent(false);
    setMode(next);
    void signIn.reset();
  }

  return (
    <FormScreen
      title="Sign in"
      subtitle="Welcome back. Use the same account as the website."
      footer={
        <FooterText>
          New here? <TextLink label="Create an account" onPress={() => router.replace('/sign-up')} />
        </FooterText>
      }>
      <GoogleButton onError={setError} />
      <Divider />

      {mode === 'password' && (
        <>
          <EmailField value={email} onChangeText={setEmail} />
          <PasswordField
            value={password}
            onChangeText={setPassword}
            returnKeyType="go"
            onSubmitEditing={signInWithPassword}
          />
          <FormError message={error} />
          <Button
            label="Sign in"
            loading={loading}
            disabled={!email.trim() || !password}
            onPress={signInWithPassword}
          />
          <FooterText>
            <TextLink label="Forgot password?" onPress={() => router.push('/forgot-password')} />
            {'   ·   '}
            <TextLink label="Email me a code instead" onPress={() => switchMode('code')} />
          </FooterText>
        </>
      )}

      {mode === 'code' && !codeSent && (
        <>
          <EmailField value={email} onChangeText={setEmail} returnKeyType="send" onSubmitEditing={sendCode} />
          <FormError message={error} />
          <Button label="Email me a code" loading={loading} disabled={!email.trim()} onPress={sendCode} />
          <FooterText>
            <TextLink label="Use my password instead" onPress={() => switchMode('password')} />
          </FooterText>
        </>
      )}

      {mode === 'code' && codeSent && (
        <CodeStep
          email={email.trim()}
          loading={loading}
          error={error}
          onSubmit={verifyCode}
          onResend={sendCode}
          onBack={() => switchMode('code')}
        />
      )}

      {mode === 'trust' && (
        <CodeStep
          email={email.trim()}
          intro={`New device: we sent a code to ${email.trim()} to confirm it’s you.`}
          backLabel="Cancel"
          loading={loading}
          error={error}
          onSubmit={verifyTrustCode}
          onResend={resendTrustCode}
          onBack={() => switchMode('password')}
        />
      )}
    </FormScreen>
  );
}
