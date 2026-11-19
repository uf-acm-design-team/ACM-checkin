import type { MemberCheckInError, MemberCheckInErrorCode } from './member-check-in';
import type { LocationFailure } from './location';
import { CheckInNetworkError } from './supabase/member-check-in';

/** The one thing the member can do about a problem; the screen supplies the handler. */
export type NextStep = 'retry' | 'refresh-meetings' | 'sign-in' | 'finish-profile' | 'open-settings';

/**
 * Everything that can go wrong on the check-in screen, as the member sees it:
 * a title, one plain sentence saying what happened, and the next step when
 * there is one. `devDetail` is for whoever is running the app locally and is
 * only shown in development builds; it is the only place server or database
 * text appears.
 */
export type Problem = {
  title: string;
  tone: 'warn' | 'bad';
  body: string;
  next?: NextStep;
  devDetail?: string;
};

/** What a reply's copy can depend on besides the reply itself. */
export type ReplyContext = {
  meetingTitle: string;
  /** Ids of the questions on the form the member filled in. */
  questionIds: string[];
  /** Accuracy of the fix that was sent, in metres, when there was one. */
  accuracy: number | null;
};

const TRY_AGAIN_LATER = 'Something unexpected went wrong. Try again in a moment.';

/**
 * A failure reply from member-check-in. Branches on the contract's stable
 * `code`, never on the HTTP status or the `error` wording, and never shows
 * `error` itself outside development: it is written for developers as much
 * as members and changes without notice.
 */
export function describeReplyFailure(reply: MemberCheckInError, context: ReplyContext): Problem {
  // not_implemented was the stub's code before #77 (the real check-in logic)
  // and is gone from its contract; widened so this compiles either side of it.
  const code: MemberCheckInErrorCode | 'not_implemented' = reply.code;
  const devDetail = `${code}: ${reply.error}`;

  switch (code) {
    case 'unauthenticated':
      return {
        title: 'Please sign in again',
        tone: 'bad',
        body: 'Your session has ended, so we couldn’t check you in. Sign in again and we’ll bring you back here.',
        next: 'sign-in',
        devDetail,
      };
    case 'no_profile':
      return {
        title: 'Finish your profile first',
        tone: 'bad',
        body: 'Officers need your name for the attendance list. Finish your profile, then scan the code again.',
        next: 'finish-profile',
        devDetail,
      };
    case 'wrong_password':
      // The field above is marked too; fixing it and tapping Check in is the retry.
      return {
        title: 'Wrong meeting password',
        tone: 'bad',
        body: 'That password doesn’t match this meeting. Check it with an officer and enter it again.',
        devDetail,
      };
    case 'outside_geofence': {
      const geo = (reply as Extract<MemberCheckInError, { code: 'outside_geofence' }>).geo;
      if (geo.kind === 'location_required') {
        // The app sends a fix whenever its copy of the meeting is geo-locked
        // with a pin, so the meeting changed after the screen loaded it.
        return {
          title: 'This meeting now checks your location',
          tone: 'warn',
          body: 'Location checks were turned on after you opened this meeting. Refresh meetings and check in again.',
          next: 'refresh-meetings',
          devDetail,
        };
      }
      // The radius isn't widened for a poor fix (lib/geo.ts), so a vague fix
      // indoors reads as "far away". Say which it is.
      if (context.accuracy != null && context.accuracy > geo.radius) {
        return {
          title: 'We couldn’t pin down your location',
          tone: 'warn',
          body: `Your phone could only place you within about ${Math.round(context.accuracy)} m. Step near a window or outside and try again.`,
          next: 'retry',
          devDetail: `${devDetail} (radius ${geo.radius} m)`,
        };
      }
      // Same title as web's TooFarState.
      return {
        title: `Move about ${geo.metresAway} m closer`,
        tone: 'warn',
        body: `Check-in works within ${geo.radius} m of the meeting. Head inside and try again; your answers are still here.`,
        next: 'retry',
        devDetail,
      };
    }
    case 'org_not_found':
      // "Scan another code" is always on the screen, so no button here.
      return {
        title: 'We couldn’t find this club',
        tone: 'bad',
        body: 'This club’s link may have changed. Scan the QR code again.',
        devDetail,
      };
    case 'no_active_meeting':
      return {
        title: 'No meeting is open right now',
        tone: 'warn',
        body: 'Check-in closed before yours arrived. Refresh to see if a meeting is open.',
        next: 'refresh-meetings',
        devDetail,
      };
    case 'meeting_closed':
      return {
        title: 'This meeting has closed',
        tone: 'warn',
        body: `Check-in for ${context.meetingTitle} closed before yours arrived. Refresh to see what’s open now.`,
        next: 'refresh-meetings',
        devDetail,
      };
    case 'invalid_answers': {
      const { answerErrors } = reply as Extract<MemberCheckInError, { code: 'invalid_answers' }>;
      // Errors for questions this form doesn't have can't be shown on it: the
      // officer edited the form after the screen loaded it.
      const known = new Set(context.questionIds);
      if (Object.keys(answerErrors).some((id) => !known.has(id))) {
        return {
          title: 'The questions have changed',
          tone: 'warn',
          body: 'This meeting’s questions changed after you opened it. Refresh meetings to get the new ones.',
          next: 'refresh-meetings',
          devDetail,
        };
      }
      return {
        title: 'Check your answers',
        tone: 'bad',
        body: 'Some answers need fixing. They’re marked on the questions above.',
        devDetail,
      };
    }
    case 'invalid_request': {
      // The app builds the body, so this is an app bug, not the member's.
      const { fieldErrors } = reply as Extract<MemberCheckInError, { code: 'invalid_request' }>;
      const fields = Object.entries(fieldErrors).map(([field, message]) => `${field}: ${message}`);
      return {
        title: 'Check-in didn’t go through',
        tone: 'bad',
        body: 'The app sent something the server couldn’t accept. Try again, and update the app if it keeps happening.',
        next: 'retry',
        devDetail: [devDetail, ...fields].join('\n'),
      };
    }
    case 'server_error':
      return {
        title: 'Something went wrong on our end',
        tone: 'bad',
        body: 'The check-in service hit a problem and couldn’t record your check-in. Try again in a moment.',
        next: 'retry',
        devDetail,
      };
    case 'not_implemented':
      return {
        title: 'Check-in isn’t available yet',
        tone: 'warn',
        body: 'Checking in from the app isn’t switched on yet. Use the check-in page on the web for now.',
        devDetail: `${devDetail}. The app reached the stub member-check-in; #77 replaces it.`,
      };
    case 'method_not_allowed':
    default:
      // method_not_allowed is an app bug (it always POSTs); anything else is a
      // code newer than this build.
      return { title: 'Check-in didn’t go through', tone: 'bad', body: TRY_AGAIN_LATER, next: 'retry', devDetail };
  }
}

/**
 * Something other than member-check-in answered (no contract reply), so the
 * HTTP status is all there is to go on: the gateway, a proxy, or the
 * platform's relay.
 */
export function describeHttpFailure(status: number): Problem {
  if (status === 429) {
    return {
      title: 'Too many check-ins at once',
      tone: 'warn',
      body: 'Lots of people are checking in right now. Wait a few seconds and try again.',
      next: 'retry',
      devDetail: 'HTTP 429 from the gateway.',
    };
  }
  return {
    title: 'Check-in service unavailable',
    tone: 'bad',
    body: 'The check-in service isn’t answering right now. Try again in a moment.',
    next: 'retry',
    devDetail:
      status === 404
        ? 'HTTP 404: the member-check-in function isn’t running. Start it with `npm run dev:functions` in the repo root.'
        : `HTTP ${status} with no member-check-in reply.`,
  };
}

/** callMemberCheckIn threw: no answer at all, or a bug before the request. */
export function describeSendFailure(error: unknown): Problem {
  const devDetail = error instanceof Error ? error.message : String(error);
  if (error instanceof CheckInNetworkError && error.timedOut) {
    return {
      title: 'Check-in is taking too long',
      tone: 'bad',
      body: 'We didn’t hear back in time. Try again; if the first try went through, you’ll see you’re already checked in.',
      next: 'retry',
      devDetail,
    };
  }
  if (error instanceof CheckInNetworkError) {
    return {
      title: 'You’re offline',
      tone: 'bad',
      body: 'Your phone couldn’t reach the server. Check your Wi-Fi or data and try again.',
      next: 'retry',
      devDetail,
    };
  }
  return { title: 'Something went wrong', tone: 'bad', body: TRY_AGAIN_LATER, next: 'retry', devDetail };
}

/** Loading the club or its open meetings failed (the query threw, not "none found"). */
export function describeLoadFailure(what: 'club' | 'meetings', error: unknown): Problem {
  return {
    title: what === 'club' ? 'Couldn’t load this club' : 'Couldn’t load meetings',
    tone: 'bad',
    body: 'Check your connection and try again.',
    next: 'retry',
    // DataError's message names the query, and spells out a rejected Clerk token.
    devDetail: error instanceof Error ? error.message : String(error),
  };
}

/** No location to send for a geo-locked meeting. */
export function describeLocationFailure(failure: LocationFailure): Problem {
  switch (failure.kind) {
    case 'denied':
      // Once the OS stops asking, only Settings can turn it back on.
      return failure.canAskAgain
        ? {
            title: 'Location access is off',
            tone: 'bad',
            body: 'This meeting checks that you’re in the room, so check-in needs your location.',
            next: 'retry',
          }
        : {
            title: 'Location access is off',
            tone: 'bad',
            body: 'This meeting checks that you’re in the room. Turn on location for ACM Check-In in Settings, then try again.',
            next: 'open-settings',
          };
    case 'services-off':
      return {
        title: 'Location Services are off',
        tone: 'bad',
        body: 'Turn on Location Services in your phone’s settings, then try again.',
        next: 'retry',
      };
    case 'timeout':
      return {
        title: 'Couldn’t find your location in time',
        tone: 'bad',
        body: 'Your phone took too long to get a location fix. Step near a window or outside and try again.',
        next: 'retry',
      };
    case 'unavailable':
      return {
        title: 'Couldn’t get your location',
        tone: 'bad',
        body: 'Your phone couldn’t work out where you are. Step near a window or outside and try again.',
        next: 'retry',
      };
  }
}
