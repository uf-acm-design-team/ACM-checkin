import type { useSignIn, useSignUp } from '@clerk/expo';

import { clerkErrorMessage } from '@/lib/clerk-errors';

type SignIn = ReturnType<typeof useSignIn>['signIn'];
type SignUp = ReturnType<typeof useSignUp>['signUp'];

/**
 * True when Clerk wants an emailed code before it will finish the sign-in.
 * Device Trust does this after a correct password on a phone Clerk hasn't
 * seen before (`needs_client_trust`); email-code MFA looks the same.
 */
export function needsEmailSecondFactor(signIn: SignIn): boolean {
  if (signIn.status !== 'needs_client_trust' && signIn.status !== 'needs_second_factor') return false;
  return signIn.supportedSecondFactors.some((factor) => factor.strategy === 'email_code');
}

/**
 * Activates the session once a sign-in's checks have passed. The root
 * navigator then moves the user to onboarding or the tabs. Returns an error
 * message, or null on success.
 */
export async function finishSignIn(signIn: SignIn): Promise<string | null> {
  if (signIn.status !== 'complete') return unsupportedStepMessage(signIn.status);
  const finalized = await signIn.finalize();
  return finalized.error ? clerkErrorMessage(finalized.error) : null;
}

/**
 * The sign-in screen handles the emailed-code second step itself (see
 * needsEmailSecondFactor). Anything left here is a step the app can't do yet,
 * such as an authenticator app (TOTP) or a texted code.
 */
function unsupportedStepMessage(status: string | null): string {
  if (status === 'needs_second_factor') {
    return 'Your account uses two-step verification (like an authenticator app), which this app doesn’t support yet. Sign in on the website instead.';
  }
  if (status === 'needs_client_trust') {
    // Device Trust only applies to passwords, so a code sign-in skips it.
    return 'Clerk wants to confirm this new device in a way this app doesn’t support yet. Use “Email me a code instead”.';
  }
  return `Sign-in needs another step this app doesn't support yet (${status}).`;
}

/** Same as finishSignIn, for a sign-up whose email was just verified. */
export async function finishSignUp(signUp: SignUp): Promise<string | null> {
  if (signUp.status !== 'complete') return missingFieldsMessage(signUp.missingFields, signUp.status);
  const finalized = await signUp.finalize();
  return finalized.error ? clerkErrorMessage(finalized.error) : null;
}

/** Clerk wants more before it will create the account (a dashboard setting, not user error). */
export function missingFieldsMessage(missingFields: readonly string[], status?: string | null): string {
  const missing = missingFields.join(', ') || status || 'more information';
  return `Clerk still needs: ${missing}. Check the Clerk app's sign-up settings.`;
}
