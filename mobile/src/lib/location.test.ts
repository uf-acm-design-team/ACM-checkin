import { getCheckInLocation } from './location';

const mockServicesEnabled = jest.fn();
const mockRequestPermission = jest.fn();
const mockGetPosition = jest.fn();
jest.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  hasServicesEnabledAsync: () => mockServicesEnabled(),
  requestForegroundPermissionsAsync: () => mockRequestPermission(),
  getCurrentPositionAsync: (options: unknown) => mockGetPosition(options),
}));

beforeEach(() => {
  mockServicesEnabled.mockReset().mockResolvedValue(true);
  mockRequestPermission.mockReset();
  mockGetPosition.mockReset();
});

it('returns the fix once permission is granted', async () => {
  mockRequestPermission.mockResolvedValue({ granted: true, canAskAgain: true });
  mockGetPosition.mockResolvedValue({ coords: { latitude: 29.64, longitude: -82.35, accuracy: 12 } });

  await expect(getCheckInLocation()).resolves.toEqual({
    ok: true,
    location: { latitude: 29.64, longitude: -82.35, accuracy: 12 },
  });
  expect(mockGetPosition).toHaveBeenCalledWith({ accuracy: 4 });
});

it('reports a denied permission without asking for a fix', async () => {
  mockRequestPermission.mockResolvedValue({ granted: false, canAskAgain: false });

  await expect(getCheckInLocation()).resolves.toEqual({
    ok: false,
    failure: { kind: 'denied', canAskAgain: false },
  });
  expect(mockGetPosition).not.toHaveBeenCalled();
});

it('reports location as unavailable when the fix fails', async () => {
  mockRequestPermission.mockResolvedValue({ granted: true, canAskAgain: true });
  mockGetPosition.mockRejectedValue(new Error('Location services are disabled'));

  const result = await getCheckInLocation();
  expect(result).toMatchObject({ ok: false, failure: { kind: 'unavailable' } });
});

it('gives up after the timeout', async () => {
  mockRequestPermission.mockResolvedValue({ granted: true, canAskAgain: true });
  mockGetPosition.mockReturnValue(new Promise(() => {}));

  await expect(getCheckInLocation(10)).resolves.toEqual({ ok: false, failure: { kind: 'timeout' } });
});

it('reports Location Services being off before asking for permission', async () => {
  mockServicesEnabled.mockResolvedValue(false);

  await expect(getCheckInLocation()).resolves.toEqual({ ok: false, failure: { kind: 'services-off' } });
  expect(mockRequestPermission).not.toHaveBeenCalled();
});

it('carries on when it cannot tell whether Location Services are on', async () => {
  mockServicesEnabled.mockRejectedValue(new Error('not supported'));
  mockRequestPermission.mockResolvedValue({ granted: true, canAskAgain: true });
  mockGetPosition.mockResolvedValue({ coords: { latitude: 29.64, longitude: -82.35, accuracy: null } });

  await expect(getCheckInLocation()).resolves.toMatchObject({ ok: true });
});
