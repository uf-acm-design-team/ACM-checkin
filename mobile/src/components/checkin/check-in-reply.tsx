import type { ReactNode } from 'react';
import { Linking } from 'react-native';

import { Button } from '@/components/button';
import {
  describeHttpFailure,
  describeLocationFailure,
  describeReplyFailure,
  type NextStep,
  type Problem,
  type ReplyContext,
} from '@/lib/check-in-problems';
import type { LocationFailure } from '@/lib/location';
import type { MemberCheckInResult } from '@/lib/supabase';

import { Muted, Panel } from './panel';

const NEXT_STEP_LABELS: Record<NextStep, string> = {
  retry: 'Try again',
  'refresh-meetings': 'Refresh meetings',
  'sign-in': 'Sign in again',
  'finish-profile': 'Finish your profile',
  'open-settings': 'Open Settings',
};

export type NextStepHandlers = Partial<Record<NextStep, () => void>>;

/**
 * Any failure on the check-in screen: what happened, then the one button that
 * helps, when the screen gave a handler for it. The "Dev:" line is only
 * shown in development builds.
 */
export function ProblemPanel({
  problem,
  on,
  children,
}: {
  problem: Problem;
  on: NextStepHandlers;
  children?: ReactNode;
}) {
  const action = problem.next ? on[problem.next] : undefined;
  return (
    <Panel tone={problem.tone} title={problem.title}>
      <Muted>{problem.body}</Muted>
      {problem.next && action ? <Button label={NEXT_STEP_LABELS[problem.next]} onPress={action} /> : null}
      {children}
      {__DEV__ && problem.devDetail ? <Muted>Dev: {problem.devDetail}</Muted> : null}
    </Panel>
  );
}

/**
 * Progress toward membership, which #77 adds to a new check-in's success
 * reply. Read structurally until this branch's contract has the field.
 */
export function membershipProgress(result: MemberCheckInResult): { attended: number; threshold: number } | null {
  const membership = (result.reply as { membership?: unknown } | null)?.membership;
  if (!membership || typeof membership !== 'object') return null;
  const { attended, threshold } = membership as Record<string, unknown>;
  return typeof attended === 'number' && typeof threshold === 'number' ? { attended, threshold } : null;
}

/**
 * What the server said. A failure gets a plain-language problem built from its
 * `code` (lib/check-in-problems.ts); answer and password errors are also shown
 * on the form itself.
 */
export function CheckInReply({
  result,
  context,
  on,
}: {
  result: MemberCheckInResult;
  context: ReplyContext;
  on: NextStepHandlers;
}) {
  const { reply } = result;

  if (!reply) return <ProblemPanel problem={describeHttpFailure(result.status)} on={on} />;
  if (!reply.ok) return <ProblemPanel problem={describeReplyFailure(reply, context)} on={on} />;

  const membership = reply.alreadyCheckedIn ? null : membershipProgress(result);
  return (
    <Panel tone="good" title={reply.alreadyCheckedIn ? 'You’re already checked in' : 'Checked in'}>
      <Muted>
        {reply.alreadyCheckedIn
          ? `Your check-in to ${context.meetingTitle} was already recorded.`
          : `You’re checked in to ${context.meetingTitle}.`}
      </Muted>
      {membership ? (
        <Muted>
          {membership.attended >= membership.threshold
            ? `That’s ${membership.attended} meetings. You’re an active member.`
            : `${membership.attended} of ${membership.threshold} meetings toward membership.`}
        </Muted>
      ) : null}
    </Panel>
  );
}

/** No location to send. Denied is fixed in Settings once the OS stops asking; the rest by retrying. */
export function LocationProblem({ failure, onRetry }: { failure: LocationFailure; onRetry: () => void }) {
  const problem = describeLocationFailure(failure);
  return (
    <ProblemPanel problem={problem} on={{ retry: onRetry, 'open-settings': () => Linking.openSettings() }}>
      {/* Back from Settings, they still need a way to send. */}
      {problem.next === 'open-settings' ? <Button label="Try again" variant="secondary" onPress={onRetry} /> : null}
    </ProblemPanel>
  );
}
