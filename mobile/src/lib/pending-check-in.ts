import { router } from 'expo-router';
import { useEffect } from 'react';

/**
 * The org a member was checking into when their session expired. "Sign in
 * again" signs out, which unmounts the check-in screen; once they're back in
 * (and past onboarding, if needed) the app reopens that check-in instead of
 * leaving them on Home. Kept in memory only: if the app is closed meanwhile,
 * they scan the code again.
 */
let pendingOrgSlug: string | null = null;

export function rememberCheckIn(orgSlug: string) {
  pendingOrgSlug = orgSlug;
}

/** Returns the remembered org (once) and forgets it. */
export function takePendingCheckIn(): string | null {
  const slug = pendingOrgSlug;
  pendingOrgSlug = null;
  return slug;
}

/** In the root navigator: reopen the remembered check-in once the member is fully signed in. */
export function useResumePendingCheckIn(status: string) {
  useEffect(() => {
    if (status !== 'complete') return;
    const orgSlug = takePendingCheckIn();
    if (orgSlug) router.push({ pathname: '/checkin/[orgSlug]', params: { orgSlug } });
  }, [status]);
}
