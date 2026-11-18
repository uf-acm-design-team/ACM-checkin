import {
  describeHttpFailure,
  describeLoadFailure,
  describeLocationFailure,
  describeReplyFailure,
  describeSendFailure,
  type Problem,
  type ReplyContext,
} from './check-in-problems';
import type { MemberCheckInError } from './member-check-in';
import { CheckInNetworkError } from './supabase/member-check-in';

const context: ReplyContext = { meetingTitle: 'General Body Meeting', questionIds: ['name'], accuracy: null };
const RAW = 'RAW SERVER TEXT';

// One reply per code member-check-in can send (this branch's contract and #77's).
const replies = [
  { code: 'invalid_request', fieldErrors: { meetingId: 'Expected a meeting UUID.' } },
  { code: 'unauthenticated' },
  { code: 'no_profile' },
  { code: 'wrong_password' },
  { code: 'outside_geofence', geo: { kind: 'too_far', metresAway: 340, radius: 200 } },
  { code: 'outside_geofence', geo: { kind: 'location_required' } },
  { code: 'org_not_found' },
  { code: 'method_not_allowed' },
  { code: 'no_active_meeting' },
  { code: 'meeting_closed' },
  { code: 'invalid_answers', answerErrors: { name: 'This question is required.' } },
  { code: 'server_error' },
  { code: 'not_implemented' },
  { code: 'a_code_from_a_newer_server' },
].map((extra) => ({ ok: false, error: RAW, ...extra }) as MemberCheckInError);

/** A title, one plain body, and nothing from the server outside devDetail. */
function expectPlain(problem: Problem) {
  expect(problem.title).toBeTruthy();
  expect(problem.body).toMatch(/[.!]$/);
  expect(`${problem.title} ${problem.body}`).not.toContain(RAW);
}

describe('describeReplyFailure', () => {
  it.each(replies.map((reply) => [reply.code, reply] as const))('%s has plain copy', (_code, reply) => {
    const problem = describeReplyFailure(reply, context);
    expectPlain(problem);
    expect(problem.devDetail).toContain(RAW);
  });

  it('gives every code its own title except the catch-alls', () => {
    const titles = replies.map((reply) => describeReplyFailure(reply, context).title);
    const generic = 'Check-in didn’t go through';
    // invalid_request, method_not_allowed and unknown codes share the generic title.
    expect(titles.filter((title) => title === generic)).toHaveLength(3);
    const specific = titles.filter((title) => title !== generic);
    expect(new Set(specific).size).toBe(specific.length);
  });

  it('keeps field errors in the dev detail only', () => {
    const problem = describeReplyFailure(replies[0], context);
    expect(problem.body).not.toContain('meetingId');
    expect(problem.devDetail).toContain('meetingId: Expected a meeting UUID.');
  });

  it('says how far, from the structured geofence fields', () => {
    const tooFar = replies.find((r) => r.code === 'outside_geofence')!;
    expect(describeReplyFailure(tooFar, context)).toMatchObject({
      title: 'Move about 340 m closer',
      body: expect.stringContaining('within 200 m'),
      next: 'retry',
    });
  });

  it('blames the fix instead when it was less precise than the radius', () => {
    const tooFar = replies.find((r) => r.code === 'outside_geofence')!;
    expect(describeReplyFailure(tooFar, { ...context, accuracy: 850.4 })).toMatchObject({
      title: 'We couldn’t pin down your location',
      body: expect.stringContaining('about 850 m'),
    });
    // A precise fix is taken at its word.
    expect(describeReplyFailure(tooFar, { ...context, accuracy: 15 }).title).toBe('Move about 340 m closer');
  });

  it('spots answer errors for questions the form no longer matches', () => {
    const invalid = replies.find((r) => r.code === 'invalid_answers')!;
    expect(describeReplyFailure(invalid, context)).toMatchObject({ title: 'Check your answers' });
    expect(describeReplyFailure(invalid, { ...context, questionIds: ['year'] })).toMatchObject({
      title: 'The questions have changed',
      next: 'refresh-meetings',
    });
  });

  it('names the meeting that closed', () => {
    const closed = replies.find((r) => r.code === 'meeting_closed')!;
    expect(describeReplyFailure(closed, context).body).toContain('General Body Meeting');
  });
});

describe('describeHttpFailure', () => {
  it.each([404, 429, 500, 502, 503, 504])('%i has plain copy and a retry', (status) => {
    const problem = describeHttpFailure(status);
    expectPlain(problem);
    expect(problem.next).toBe('retry');
  });

  it('points developers at dev:functions for a 404 only', () => {
    expect(describeHttpFailure(404).devDetail).toContain('npm run dev:functions');
    expect(describeHttpFailure(502).devDetail).not.toContain('dev:functions');
  });
});

describe('describeSendFailure', () => {
  it('tells a timeout from being offline', () => {
    const aborted = Object.assign(new Error('Aborted'), { name: 'AbortError' });
    expect(describeSendFailure(new CheckInNetworkError(aborted)).title).toBe('Check-in is taking too long');
    expect(describeSendFailure(new CheckInNetworkError(new TypeError('Network request failed'))).title).toBe(
      'Couldn’t reach the server',
    );
  });

  it('keeps an unexpected error out of the copy', () => {
    const problem = describeSendFailure(new Error(RAW));
    expectPlain(problem);
    expect(problem.devDetail).toBe(RAW);
  });
});

describe('describeLoadFailure', () => {
  it.each(['club', 'meetings'] as const)('keeps the %s query error in the dev detail', (what) => {
    const problem = describeLoadFailure(what, new Error(RAW));
    expectPlain(problem);
    expect(problem).toMatchObject({ next: 'retry', devDetail: RAW });
  });
});

describe('describeLocationFailure', () => {
  it.each([
    [{ kind: 'denied', canAskAgain: true }, 'retry'],
    [{ kind: 'denied', canAskAgain: false }, 'open-settings'],
    [{ kind: 'services-off' }, 'retry'],
    [{ kind: 'timeout' }, 'retry'],
    [{ kind: 'unavailable' }, 'retry'],
  ] as const)('%o offers %s', (failure, next) => {
    const problem = describeLocationFailure(failure);
    expectPlain(problem);
    expect(problem.next).toBe(next);
  });
});
