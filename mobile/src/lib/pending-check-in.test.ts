import { renderHook } from '@testing-library/react-native';

import { rememberCheckIn, takePendingCheckIn, useResumePendingCheckIn } from './pending-check-in';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...args: unknown[]) => mockPush(...args) } }));

beforeEach(() => {
  mockPush.mockClear();
  takePendingCheckIn();
});

describe('pending check-in', () => {
  it('hands the remembered org back once', () => {
    rememberCheckIn('acm');
    expect(takePendingCheckIn()).toBe('acm');
    expect(takePendingCheckIn()).toBeNull();
  });

  it('reopens the check-in once the member is fully signed in', async () => {
    rememberCheckIn('acm');
    const { rerender } = await renderHook(({ status }: { status: string }) => useResumePendingCheckIn(status), {
      initialProps: { status: 'signed-out' },
    });
    expect(mockPush).not.toHaveBeenCalled();

    // Signed back in but still onboarding: wait.
    await rerender({ status: 'missing' });
    expect(mockPush).not.toHaveBeenCalled();

    await rerender({ status: 'complete' });
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/checkin/[orgSlug]', params: { orgSlug: 'acm' } });

    // Only once.
    await rerender({ status: 'signed-out' });
    await rerender({ status: 'complete' });
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('does nothing on a normal sign-in', async () => {
    await renderHook(() => useResumePendingCheckIn('complete'));
    expect(mockPush).not.toHaveBeenCalled();
  });
});
