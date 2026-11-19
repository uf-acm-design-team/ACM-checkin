import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import OrgCheckInScreen from '@/app/checkin/[orgSlug]';
import { takePendingCheckIn } from '@/lib/pending-check-in';
import { colors } from '@/theme';

const mockGetOrgBySlug = jest.fn();
const mockGetOpenMeetings = jest.fn();
const mockCallMemberCheckIn = jest.fn();
const mockSupabase = { client: {} };

jest.mock('@/lib/supabase', () => {
  // The real class, so lib/check-in-problems.ts recognises it.
  const { CheckInNetworkError } = jest.requireActual('@/lib/supabase/member-check-in');
  return {
    CheckInNetworkError,
    getOrgBySlug: (...args: unknown[]) => mockGetOrgBySlug(...args),
    getOpenMeetings: (...args: unknown[]) => mockGetOpenMeetings(...args),
    callMemberCheckIn: (...args: unknown[]) => mockCallMemberCheckIn(...args),
    useSupabase: () => mockSupabase,
  };
});

const mockServicesEnabled = jest.fn();
const mockRequestLocation = jest.fn();
const mockGetPosition = jest.fn();
jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  hasServicesEnabledAsync: () => mockServicesEnabled(),
  requestForegroundPermissionsAsync: () => mockRequestLocation(),
  getCurrentPositionAsync: () => mockGetPosition(),
}));

const mockSignOut = jest.fn();
jest.mock('@clerk/expo', () => ({
  useClerk: () => ({ signOut: mockSignOut }),
}));

const mockRecheckProfile = jest.fn();
jest.mock('@/lib/profile-status', () => ({
  useProfileStatus: () => ({ status: 'complete', refresh: mockRecheckProfile, markComplete: jest.fn() }),
}));

const mockBack = jest.fn();
const mockDismissTo = jest.fn();
jest.mock('expo-router', () => ({
  router: { back: () => mockBack(), dismissTo: (href: string) => mockDismissTo(href) },
  useLocalSearchParams: () => ({ orgSlug: 'acm' }),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

const acm = {
  id: 'org-1',
  slug: 'acm',
  name: 'ACM',
  branding: { colors: { accent: colors.accentDeep } },
  created_at: '2026-01-01T00:00:00Z',
};

type Meeting = {
  id: string;
  title: string;
  description: string | null;
  start_time: string | null;
  end_time: string | null;
  is_geo_locked: boolean;
  latitude: number | null;
  longitude: number | null;
  radius_meters: number | null;
  requires_checkin_password: boolean | null;
  form_schema: unknown[];
};

function meeting(overrides: Partial<Meeting> = {}): Meeting {
  return {
    id: 'meeting-1',
    title: 'General Body Meeting',
    description: 'CSE A101',
    start_time: '2026-11-03T23:00:00Z',
    end_time: '2026-11-04T00:30:00Z',
    is_geo_locked: false,
    latitude: null,
    longitude: null,
    radius_meters: null,
    requires_checkin_password: false,
    form_schema: [],
    ...overrides,
  };
}

const geoLocked = { is_geo_locked: true, latitude: 29.6436, longitude: -82.3549, radius_meters: 200 };
const checkedIn = { status: 200, reply: { ok: true, meetingId: 'meeting-1', alreadyCheckedIn: false } };

beforeEach(() => {
  mockGetOrgBySlug.mockReset().mockResolvedValue(acm);
  mockGetOpenMeetings.mockReset().mockResolvedValue([meeting()]);
  mockCallMemberCheckIn.mockReset().mockResolvedValue(checkedIn);
  mockServicesEnabled.mockReset().mockResolvedValue(true);
  mockRequestLocation.mockReset();
  mockGetPosition.mockReset();
  mockBack.mockReset();
  mockDismissTo.mockReset();
  mockSignOut.mockReset().mockResolvedValue(undefined);
  mockRecheckProfile.mockReset();
});

/** Render, and wait until the org and its meetings have loaded. */
async function renderScreen() {
  await render(<OrgCheckInScreen />);
  await waitFor(() => expect(screen.getByText('ACM')).toBeTruthy());
  await waitFor(() => expect(screen.queryByText('Finding open meetings…')).toBeNull());
}

async function pressCheckIn() {
  await fireEvent.press(screen.getByText('Check in'));
}

/** The body of the one call to member-check-in. */
function sentRequest() {
  expect(mockCallMemberCheckIn).toHaveBeenCalledTimes(1);
  const [client, request] = mockCallMemberCheckIn.mock.calls[0];
  expect(client).toBe(mockSupabase);
  return request;
}

describe('loading the scanned org', () => {
  it('shows loading, then the org once it loads', async () => {
    let finishLoading: (org: typeof acm) => void = () => {};
    mockGetOrgBySlug.mockReturnValue(new Promise((resolve) => (finishLoading = resolve)));
    await render(<OrgCheckInScreen />);
    expect(screen.getByText('Loading club…')).toBeTruthy();

    finishLoading(acm);
    await waitFor(() => expect(screen.getByText('ACM')).toBeTruthy());
    expect(mockGetOrgBySlug).toHaveBeenCalledWith(mockSupabase, 'acm');
  });

  it('says so when no org uses that slug', async () => {
    mockGetOrgBySlug.mockResolvedValue(null);
    await render(<OrgCheckInScreen />);
    await waitFor(() => expect(screen.getByText('We couldn’t find this club')).toBeTruthy());
    expect(mockGetOpenMeetings).not.toHaveBeenCalled();
  });

  it('shows a load error with Try again', async () => {
    mockGetOrgBySlug.mockRejectedValueOnce(new Error('getOrgBySlug: fetch failed')).mockResolvedValueOnce(acm);
    await render(<OrgCheckInScreen />);
    await waitFor(() => expect(screen.getByText('Couldn’t load this club')).toBeTruthy());
    expect(screen.getByText('Check your connection and try again.')).toBeTruthy();
    // The query's own message is a development-only detail.
    expect(screen.getByText('Dev: getOrgBySlug: fetch failed')).toBeTruthy();

    await fireEvent.press(screen.getByText('Try again'));
    await waitFor(() => expect(screen.getByText('ACM')).toBeTruthy());
  });

  it('goes back to the scanner', async () => {
    await renderScreen();
    await fireEvent.press(screen.getByText('Scan another code'));
    expect(mockBack).toHaveBeenCalled();
  });
});

describe('choosing a meeting', () => {
  it("loads the org's open meetings", async () => {
    await renderScreen();
    expect(mockGetOpenMeetings).toHaveBeenCalledWith(mockSupabase, 'org-1');
  });

  it('says so when no meeting is open, and can check again', async () => {
    mockGetOpenMeetings.mockResolvedValueOnce([]).mockResolvedValueOnce([meeting()]);
    await renderScreen();
    expect(screen.getByText('No meeting is open right now')).toBeTruthy();
    expect(screen.queryByText('Check in')).toBeNull();

    await fireEvent.press(screen.getByText('Check again'));
    await waitFor(() => expect(screen.getByText('General Body Meeting')).toBeTruthy());
    expect(mockGetOpenMeetings).toHaveBeenCalledTimes(2);
  });

  it('shows a meeting load error with Try again', async () => {
    mockGetOpenMeetings.mockRejectedValueOnce(new Error('getOpenMeetings: fetch failed'));
    await renderScreen();
    expect(screen.getByText('Couldn’t load meetings')).toBeTruthy();

    await fireEvent.press(screen.getByText('Try again'));
    await waitFor(() => expect(screen.getByText('General Body Meeting')).toBeTruthy());
  });

  it('skips the picker when exactly one meeting is open', async () => {
    await renderScreen();
    expect(screen.queryByText('Choose a meeting')).toBeNull();
    expect(screen.getByText('General Body Meeting')).toBeTruthy();
    expect(screen.queryByText('Not this one? Choose a different meeting')).toBeNull();

    await pressCheckIn();
    await waitFor(() => expect(screen.getByText('You’re in')).toBeTruthy());
    expect(sentRequest()).toEqual({ orgSlug: 'acm', meetingId: 'meeting-1', answers: {} });
  });

  it('asks which meeting when several are open, and checks into the one picked', async () => {
    mockGetOpenMeetings.mockResolvedValue([
      meeting({ id: 'meeting-1', title: 'General Body Meeting' }),
      meeting({ id: 'meeting-2', title: 'Officer Workshop', requires_checkin_password: true }),
    ]);
    await renderScreen();
    expect(screen.getByText('Choose a meeting')).toBeTruthy();
    expect(screen.queryByText('Check in')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Check in to General Body Meeting'));
    expect(screen.queryByText('Choose a meeting')).toBeNull();

    // A wrong pick isn't a dead end.
    await fireEvent.press(screen.getByText('Not this one? Choose a different meeting'));
    expect(screen.getByText('Choose a meeting')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Check in to Officer Workshop'));
    await fireEvent.changeText(screen.getByPlaceholderText('Shown at the front of the room'), 'room42');
    await pressCheckIn();
    await waitFor(() => expect(screen.getByText('You’re in')).toBeTruthy());
    expect(sentRequest()).toMatchObject({ meetingId: 'meeting-2', password: 'room42' });
  });
});

describe('meeting password', () => {
  it('is not asked for when the meeting has none', async () => {
    await renderScreen();
    expect(screen.queryByText('Meeting password')).toBeNull();

    await pressCheckIn();
    await waitFor(() => expect(mockCallMemberCheckIn).toHaveBeenCalled());
    expect(sentRequest()).not.toHaveProperty('password');
  });

  it('is required when the meeting has one', async () => {
    mockGetOpenMeetings.mockResolvedValue([meeting({ requires_checkin_password: true })]);
    await renderScreen();
    expect(screen.getByText('Meeting password')).toBeTruthy();

    await pressCheckIn();
    expect(screen.getByText('Enter the meeting password.')).toBeTruthy();
    expect(mockCallMemberCheckIn).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByPlaceholderText('Shown at the front of the room'), 'room42');
    await pressCheckIn();
    await waitFor(() => expect(screen.getByText('You’re in')).toBeTruthy());
    expect(sentRequest()).toMatchObject({ password: 'room42' });
  });

  it('marks the field when the server says the password is wrong', async () => {
    mockGetOpenMeetings.mockResolvedValue([meeting({ requires_checkin_password: true })]);
    mockCallMemberCheckIn.mockResolvedValue({
      status: 403,
      reply: { ok: false, code: 'wrong_password', error: 'Incorrect meeting password.' },
    });
    await renderScreen();
    await fireEvent.changeText(screen.getByPlaceholderText('Shown at the front of the room'), 'nope');
    await pressCheckIn();

    await waitFor(() => expect(screen.getByText('Wrong meeting password')).toBeTruthy());
    expect(screen.getByText('That’s not the password for this meeting.')).toBeTruthy();
    expect(screen.getByText('Check in')).toBeTruthy();
  });
});

describe("the meeting's questions", () => {
  const form_schema = [
    { id: 'name', type: 'short_text', label: 'Preferred name', required: true },
    { id: 'notes', type: 'long_text', label: 'Anything else?', required: false },
    { id: 'year', type: 'multiple_choice', label: 'Year', required: true, options: ['1st', '2nd'] },
    { id: 'topics', type: 'checkboxes', label: 'Topics', required: true, options: ['AI', 'Web', 'Mobile'] },
    { id: 'major', type: 'dropdown', label: 'Major', required: false, options: ['CS', 'CE'] },
    { id: 'rating', type: 'scale', label: 'Rate it', required: true, scale: { min: 1, max: 5 } },
  ];

  beforeEach(() => {
    mockGetOpenMeetings.mockResolvedValue([meeting({ form_schema })]);
  });

  it('renders every question with a control for its type', async () => {
    await renderScreen();
    expect(screen.getByText('6 questions')).toBeTruthy();
    expect(screen.getByLabelText('Preferred name')).toBeTruthy();
    expect(screen.getByLabelText('Anything else?')).toBeTruthy();
    expect(screen.getAllByRole('radio').map((el) => el.props.accessibilityLabel)).toEqual(['1st', '2nd', 'CS', 'CE']);
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    expect(screen.getByLabelText('Rate it: 5')).toBeTruthy();
  });

  it('blocks check-in until the required ones are answered', async () => {
    await renderScreen();
    await pressCheckIn();

    expect(mockCallMemberCheckIn).not.toHaveBeenCalled();
    expect(screen.getByText('Answer the required questions before checking in.')).toBeTruthy();
    expect(screen.getByText('This question is required.')).toBeTruthy();
    expect(screen.getByText('Select an option.')).toBeTruthy();
    expect(screen.getByText('Select at least one option.')).toBeTruthy();
    expect(screen.getByText('Pick a value.')).toBeTruthy();
  });

  it('sends the answers, keyed by question id', async () => {
    await renderScreen();
    await fireEvent.changeText(screen.getByLabelText('Preferred name'), '  Ada ');
    await fireEvent.press(screen.getByLabelText('2nd'));
    await fireEvent.press(screen.getByLabelText('Mobile'));
    await fireEvent.press(screen.getByLabelText('AI'));
    await fireEvent.press(screen.getByLabelText('Rate it: 4'));

    await pressCheckIn();
    await waitFor(() => expect(screen.getByText('You’re in')).toBeTruthy());
    expect(sentRequest()).toEqual({
      orgSlug: 'acm',
      meetingId: 'meeting-1',
      answers: { name: 'Ada', year: '2nd', topics: ['AI', 'Mobile'], rating: 4 },
    });
  });

  it('clears a question’s error once it is answered', async () => {
    await renderScreen();
    await pressCheckIn();
    expect(screen.getByText('This question is required.')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Preferred name'), 'Ada');
    expect(screen.queryByText('This question is required.')).toBeNull();
    expect(screen.getByText('Pick a value.')).toBeTruthy();
  });

  it("shows the server's answer errors on the questions", async () => {
    mockGetOpenMeetings.mockResolvedValue([
      meeting({ form_schema: [{ id: 'name', type: 'short_text', label: 'Preferred name', required: false }] }),
    ]);
    mockCallMemberCheckIn.mockResolvedValue({
      status: 422,
      reply: {
        ok: false,
        code: 'invalid_answers',
        error: 'Answer the required questions before checking in.',
        answerErrors: { name: 'This question is required.' },
      },
    });
    await renderScreen();
    await pressCheckIn();

    await waitFor(() => expect(screen.getByText('Check your answers')).toBeTruthy());
    expect(screen.getByText('This question is required.')).toBeTruthy();
  });
});

describe('location', () => {
  it('is never asked for when the meeting is not geo-locked', async () => {
    await renderScreen();
    await pressCheckIn();
    await waitFor(() => expect(screen.getByText('You’re in')).toBeTruthy());

    expect(mockRequestLocation).not.toHaveBeenCalled();
    expect(sentRequest()).not.toHaveProperty('latitude');
  });

  it('is not asked for a geo-locked meeting with no pin', async () => {
    mockGetOpenMeetings.mockResolvedValue([meeting({ is_geo_locked: true })]);
    await renderScreen();
    await pressCheckIn();
    await waitFor(() => expect(screen.getByText('You’re in')).toBeTruthy());
    expect(mockRequestLocation).not.toHaveBeenCalled();
  });

  it('is asked for on Check in, not on opening, and sent with the check-in', async () => {
    mockGetOpenMeetings.mockResolvedValue([meeting(geoLocked)]);
    mockRequestLocation.mockResolvedValue({ granted: true, canAskAgain: true });
    mockGetPosition.mockResolvedValue({ coords: { latitude: 29.6437, longitude: -82.3548, accuracy: 10 } });
    await renderScreen();
    expect(screen.getByText(/the app asks for your location/)).toBeTruthy();
    expect(mockRequestLocation).not.toHaveBeenCalled();

    await pressCheckIn();
    await waitFor(() => expect(screen.getByText('You’re in')).toBeTruthy());
    expect(mockRequestLocation).toHaveBeenCalledTimes(1);
    expect(sentRequest()).toEqual({
      orgSlug: 'acm',
      meetingId: 'meeting-1',
      answers: {},
      latitude: 29.6437,
      longitude: -82.3548,
    });
  });

  it('explains a denied permission and does not check in', async () => {
    mockGetOpenMeetings.mockResolvedValue([meeting(geoLocked)]);
    mockRequestLocation.mockResolvedValue({ granted: false, canAskAgain: false });
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    await renderScreen();
    await pressCheckIn();

    await waitFor(() => expect(screen.getByText('Location access is off')).toBeTruthy());
    expect(mockCallMemberCheckIn).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Open Settings'));
    expect(openSettings).toHaveBeenCalled();
  });

  it('shows how far away the server says the member is', async () => {
    mockGetOpenMeetings.mockResolvedValue([meeting(geoLocked)]);
    mockRequestLocation.mockResolvedValue({ granted: true, canAskAgain: true });
    mockGetPosition.mockResolvedValue({ coords: { latitude: 29.66, longitude: -82.35, accuracy: 10 } });
    mockCallMemberCheckIn.mockResolvedValue({
      status: 403,
      reply: {
        ok: false,
        code: 'outside_geofence',
        error: 'You’re 340 m outside the check-in area.',
        geo: { kind: 'too_far', metresAway: 340, radius: 200 },
      },
    });
    await renderScreen();
    await pressCheckIn();

    await waitFor(() => expect(screen.getByText('Move about 340 m closer')).toBeTruthy());
    expect(screen.getByText(/works within 200 m of the meeting/)).toBeTruthy();
  });
});

describe('the reply', () => {
  async function checkInWith(result: unknown) {
    mockCallMemberCheckIn.mockResolvedValue(result);
    await renderScreen();
    await pressCheckIn();
  }

  it('shows success and hides the form', async () => {
    await checkInWith(checkedIn);
    await waitFor(() => expect(screen.getByText('You’re in')).toBeTruthy());
    expect(screen.getByText('General Body Meeting')).toBeTruthy();
    expect(screen.getByText(/^ACM · /)).toBeTruthy();
    expect(screen.queryByText('Check in')).toBeNull();
    expect(screen.queryByText('Scan another code')).toBeNull();
  });

  it('goes back to Home from the success screen', async () => {
    await checkInWith(checkedIn);
    await waitFor(() => expect(screen.getByText('You’re in')).toBeTruthy());
    await fireEvent.press(screen.getByText('Back to Home'));
    expect(mockDismissTo).toHaveBeenCalledWith('/');
  });

  const withMembership = (attended: number, threshold: number) => ({
    ...checkedIn,
    reply: { ...checkedIn.reply, membership: { attended, threshold } },
  });

  it.each([
    [2, 3, '2 of 3 toward membership', 'One more to become a member'],
    [2, 5, '2 of 5 toward membership', '3 more to become a member'],
    [3, 3, '3 check-ins', 'You’re now a member!'],
    [4, 3, '4 check-ins', 'You’re a member'],
  ])('shows membership progress for %i of %i', async (attended, threshold, count, line) => {
    await checkInWith(withMembership(attended, threshold));
    await waitFor(() => expect(screen.getByText(count)).toBeTruthy());
    expect(screen.getByText(line)).toBeTruthy();
  });

  it('leaves progress off when the server sends none', async () => {
    await checkInWith(checkedIn);
    await waitFor(() => expect(screen.getByText('You’re in')).toBeTruthy());
    expect(screen.queryByText(/member/)).toBeNull();
  });

  it('gives already-checked-in its own friendly screen, not an error', async () => {
    await checkInWith({ status: 200, reply: { ok: true, meetingId: 'meeting-1', alreadyCheckedIn: true } });
    await waitFor(() => expect(screen.getByText('You’re already checked in')).toBeTruthy());
    expect(screen.getByText('General Body Meeting')).toBeTruthy();
    expect(screen.getByText('Your check-in was recorded earlier. You’re all set.')).toBeTruthy();
    expect(screen.queryByText('Check in')).toBeNull();
    expect(screen.getByText('Back to Home')).toBeTruthy();
  });
});

/** Every failure, as the member sees it in a release build (no dev details). */
describe('what went wrong', () => {
  const g = globalThis as { __DEV__?: boolean };
  const wasDev = g.__DEV__;
  afterEach(() => {
    g.__DEV__ = wasDev;
  });

  // The labels a failure's next step can carry. "Check in" and "Scan another
  // code" are always on the screen, so they aren't counted.
  const NEXT_STEPS = ['Try again', 'Refresh meetings', 'Sign in again', 'Finish your profile', 'Open Settings'];

  function expectOnlyNextStep(label: string | null) {
    for (const other of NEXT_STEPS) {
      if (other === label) expect(screen.getByText(other)).toBeTruthy();
      else expect(screen.queryByText(other)).toBeNull();
    }
  }

  async function checkInWith(result: unknown) {
    mockCallMemberCheckIn.mockResolvedValue(result);
    await renderScreen();
    await pressCheckIn();
  }

  const failure = (code: string, extra: object = {}) => ({ ok: false, code, error: 'RAW SERVER TEXT', ...extra });

  // Several codes share a status (403 = no_profile, wrong_password,
  // outside_geofence; 409 = no_active_meeting, meeting_closed), so the screen
  // must branch on `code`, never the number or the `error` wording.
  it.each([
    ['unauthenticated', 401, {}, 'Please sign in again', 'Sign in again'],
    ['no_profile', 403, {}, 'Finish your profile first', 'Finish your profile'],
    ['wrong_password', 403, {}, 'Wrong meeting password', null],
    ['outside_geofence', 403, { geo: { kind: 'too_far', metresAway: 340, radius: 200 } }, 'Move about 340 m closer', 'Try again'],
    ['outside_geofence', 403, { geo: { kind: 'location_required' } }, 'This meeting now checks your location', 'Refresh meetings'],
    ['org_not_found', 404, {}, 'We couldn’t find this club', null],
    ['method_not_allowed', 405, {}, 'Check-in didn’t go through', 'Try again'],
    ['no_active_meeting', 409, {}, 'No meeting is open right now', 'Refresh meetings'],
    ['meeting_closed', 409, {}, 'This meeting has closed', 'Refresh meetings'],
    ['invalid_answers', 422, { answerErrors: {} }, 'Check your answers', null],
    ['invalid_request', 400, { fieldErrors: { meetingId: 'Expected a meeting UUID.' } }, 'Check-in didn’t go through', 'Try again'],
    ['server_error', 500, {}, 'Something went wrong on our end', 'Try again'],
    ['not_implemented', 501, {}, 'Check-in isn’t available yet', null],
    ['a_code_from_a_newer_server', 418, {}, 'Check-in didn’t go through', 'Try again'],
  ])('%s (%i) reads "%s"', async (code, status, extra, title, nextStep) => {
    g.__DEV__ = false;
    await checkInWith({ status, reply: failure(code, extra) });

    await waitFor(() => expect(screen.getByText(title)).toBeTruthy());
    expectOnlyNextStep(nextStep);
    expect(screen.queryByText(/RAW SERVER TEXT/)).toBeNull();
    expect(screen.queryByText(/Expected a meeting UUID/)).toBeNull();
    expect(screen.queryByText(/^Dev:/)).toBeNull();
  });

  it('shows the code and server text as a development-only detail', async () => {
    await checkInWith({ status: 500, reply: failure('server_error') });
    await waitFor(() => expect(screen.getByText('Dev: server_error: RAW SERVER TEXT')).toBeTruthy());
  });

  it('sends the member to sign in again', async () => {
    await checkInWith({ status: 401, reply: failure('unauthenticated') });
    await waitFor(() => expect(screen.getByText('Sign in again')).toBeTruthy());
    await fireEvent.press(screen.getByText('Sign in again'));
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    // Remembered so the app reopens this check-in after signing back in.
    expect(takePendingCheckIn()).toBe('acm');
  });

  it('re-checks the profile so the app can open onboarding', async () => {
    await checkInWith({ status: 403, reply: failure('no_profile') });
    await waitFor(() => expect(screen.getByText('Finish your profile')).toBeTruthy());
    await fireEvent.press(screen.getByText('Finish your profile'));
    expect(mockRecheckProfile).toHaveBeenCalledTimes(1);
  });

  it('tries again after a server error', async () => {
    mockCallMemberCheckIn
      .mockResolvedValueOnce({ status: 500, reply: failure('server_error') })
      .mockResolvedValueOnce(checkedIn);
    await renderScreen();
    await pressCheckIn();
    await waitFor(() => expect(screen.getByText('Something went wrong on our end')).toBeTruthy());

    await fireEvent.press(screen.getByText('Try again'));
    await waitFor(() => expect(screen.getByText('Checked in')).toBeTruthy());
    expect(mockCallMemberCheckIn).toHaveBeenCalledTimes(2);
  });

  it('refreshes meetings when the meeting closed in the meantime', async () => {
    await checkInWith({ status: 409, reply: failure('meeting_closed') });
    await waitFor(() => expect(screen.getByText('This meeting has closed')).toBeTruthy());
    expect(
      screen.getByText('Check-in for General Body Meeting closed before yours arrived. Refresh to see what’s open now.'),
    ).toBeTruthy();

    mockGetOpenMeetings.mockResolvedValue([]);
    await fireEvent.press(screen.getByText('Refresh meetings'));
    await waitFor(() => expect(screen.getByText('No meeting is open right now')).toBeTruthy());
    expect(mockGetOpenMeetings).toHaveBeenCalledTimes(2);
  });

  it('refreshes meetings when location checks were turned on after loading', async () => {
    await checkInWith({ status: 403, reply: failure('outside_geofence', { geo: { kind: 'location_required' } }) });
    await waitFor(() => expect(screen.getByText('Refresh meetings')).toBeTruthy());

    mockGetOpenMeetings.mockResolvedValue([meeting(geoLocked)]);
    await fireEvent.press(screen.getByText('Refresh meetings'));
    await waitFor(() => expect(screen.getByText(/the app asks for your location/)).toBeTruthy());
  });

  it('says when the questions changed under the member', async () => {
    await checkInWith({
      status: 422,
      reply: failure('invalid_answers', { answerErrors: { 'new-question': 'This question is required.' } }),
    });
    await waitFor(() => expect(screen.getByText('The questions have changed')).toBeTruthy());
    expectOnlyNextStep('Refresh meetings');
  });

  it('blames a vague location fix, not the distance, when the fix was poor', async () => {
    mockGetOpenMeetings.mockResolvedValue([meeting(geoLocked)]);
    mockRequestLocation.mockResolvedValue({ granted: true, canAskAgain: true });
    mockGetPosition.mockResolvedValue({ coords: { latitude: 29.65, longitude: -82.35, accuracy: 900 } });
    await checkInWith({
      status: 403,
      reply: failure('outside_geofence', { geo: { kind: 'too_far', metresAway: 700, radius: 200 } }),
    });

    await waitFor(() => expect(screen.getByText('We couldn’t pin down your location')).toBeTruthy());
    expect(screen.getByText(/place you within about 900 m/)).toBeTruthy();
    expectOnlyNextStep('Try again');
  });

  describe('when member-check-in itself did not answer', () => {
    it('explains when the function is not running, with a dev hint', async () => {
      await checkInWith({ status: 404, reply: null });
      await waitFor(() => expect(screen.getByText('Check-in service unavailable')).toBeTruthy());
      expect(screen.getByText(/npm run dev:functions/)).toBeTruthy();
      expectOnlyNextStep('Try again');
    });

    it('keeps the dev hint out of release builds', async () => {
      g.__DEV__ = false;
      await checkInWith({ status: 404, reply: null });
      await waitFor(() => expect(screen.getByText('Check-in service unavailable')).toBeTruthy());
      expect(screen.queryByText(/npm run dev:functions/)).toBeNull();
    });

    it.each([500, 502, 503, 504])('treats a bare %i as the service being unavailable', async (status) => {
      await checkInWith({ status, reply: null });
      await waitFor(() => expect(screen.getByText('Check-in service unavailable')).toBeTruthy());
      expect(screen.getByText(`Dev: HTTP ${status} with no member-check-in reply.`)).toBeTruthy();
    });

    it('asks the member to wait when rate limited', async () => {
      await checkInWith({ status: 429, reply: null });
      await waitFor(() => expect(screen.getByText('Too many check-ins at once')).toBeTruthy());
      expectOnlyNextStep('Try again');
    });
  });

  describe('when the request got no answer', () => {
    const { CheckInNetworkError } = jest.requireActual('@/lib/supabase/member-check-in');

    it('says the phone is offline, and tries again', async () => {
      mockCallMemberCheckIn
        .mockRejectedValueOnce(new CheckInNetworkError(new TypeError('Network request failed')))
        .mockResolvedValueOnce(checkedIn);
      await renderScreen();
      await pressCheckIn();

      await waitFor(() => expect(screen.getByText('You’re offline')).toBeTruthy());
      expect(screen.getByText('Your phone couldn’t reach the server. Check your Wi-Fi or data and try again.')).toBeTruthy();
      await fireEvent.press(screen.getByText('Try again'));
      await waitFor(() => expect(screen.getByText('Checked in')).toBeTruthy());
    });

    it('says the check-in timed out', async () => {
      const aborted = Object.assign(new Error('Aborted'), { name: 'AbortError' });
      mockCallMemberCheckIn.mockRejectedValue(new CheckInNetworkError(aborted));
      await renderScreen();
      await pressCheckIn();

      await waitFor(() => expect(screen.getByText('Check-in is taking too long')).toBeTruthy());
      expect(screen.getByText(/you’ll see you’re already checked in/)).toBeTruthy();
      expectOnlyNextStep('Try again');
    });

    it('covers an unexpected error without showing it', async () => {
      g.__DEV__ = false;
      mockCallMemberCheckIn.mockRejectedValue(new Error('undefined is not a function'));
      await renderScreen();
      await pressCheckIn();

      await waitFor(() => expect(screen.getByText('Something went wrong')).toBeTruthy());
      expect(screen.queryByText(/undefined is not a function/)).toBeNull();
      expectOnlyNextStep('Try again');
    });
  });

  describe('loading', () => {
    it('hides the query error behind a plain sentence in release builds', async () => {
      g.__DEV__ = false;
      mockGetOrgBySlug.mockRejectedValue(new Error('getOrgBySlug: JWSError JWSInvalidSignature'));
      await render(<OrgCheckInScreen />);
      await waitFor(() => expect(screen.getByText('Couldn’t load this club')).toBeTruthy());
      expect(screen.getByText('Check your connection and try again.')).toBeTruthy();
      expect(screen.queryByText(/JWSError/)).toBeNull();
    });

    it('does the same for the open meetings', async () => {
      g.__DEV__ = false;
      mockGetOpenMeetings.mockRejectedValue(new Error('getOpenMeetings: permission denied for table meetings'));
      await renderScreen();
      expect(screen.getByText('Couldn’t load meetings')).toBeTruthy();
      expect(screen.queryByText(/permission denied/)).toBeNull();
      expectOnlyNextStep('Try again');
    });
  });

  describe('location', () => {
    beforeEach(() => {
      mockGetOpenMeetings.mockResolvedValue([meeting(geoLocked)]);
    });

    it('asks again while the OS still will', async () => {
      mockRequestLocation.mockResolvedValue({ granted: false, canAskAgain: true });
      await renderScreen();
      await pressCheckIn();

      await waitFor(() => expect(screen.getByText('Location access is off')).toBeTruthy());
      expectOnlyNextStep('Try again');
      expect(mockCallMemberCheckIn).not.toHaveBeenCalled();
    });

    it('points to Location Services when they are off', async () => {
      mockServicesEnabled.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
      mockRequestLocation.mockResolvedValue({ granted: true, canAskAgain: true });
      mockGetPosition.mockResolvedValue({ coords: { latitude: 29.6437, longitude: -82.3548, accuracy: 10 } });
      await renderScreen();
      await pressCheckIn();

      await waitFor(() => expect(screen.getByText('Location Services are off')).toBeTruthy());
      expect(mockRequestLocation).not.toHaveBeenCalled();
      expect(mockCallMemberCheckIn).not.toHaveBeenCalled();

      await fireEvent.press(screen.getByText('Try again'));
      await waitFor(() => expect(screen.getByText('Checked in')).toBeTruthy());
    });

    it('says when the phone cannot get a fix', async () => {
      g.__DEV__ = false;
      mockRequestLocation.mockResolvedValue({ granted: true, canAskAgain: true });
      mockGetPosition.mockRejectedValue(new Error('kCLErrorDomain error 0'));
      await renderScreen();
      await pressCheckIn();

      await waitFor(() => expect(screen.getByText('Couldn’t get your location')).toBeTruthy());
      expect(screen.queryByText(/kCLErrorDomain/)).toBeNull();
      expectOnlyNextStep('Try again');
    });
  });
});
