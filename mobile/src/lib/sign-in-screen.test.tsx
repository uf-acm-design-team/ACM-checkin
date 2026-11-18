import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import SignInScreen from '@/app/(auth)/sign-in';

// A fake Clerk sign-in. Each method updates `status` the way Clerk would, and
// the screen reads it back after the call returns.
type Factor = { strategy: string };
const mockSignIn = {
  status: null as string | null,
  supportedSecondFactors: [] as Factor[],
  password: jest.fn(),
  finalize: jest.fn(),
  reset: jest.fn(),
  create: jest.fn(),
  emailCode: { sendCode: jest.fn(), verifyCode: jest.fn() },
  mfa: { sendEmailCode: jest.fn(), verifyEmailCode: jest.fn() },
};

jest.mock('@clerk/expo', () => ({ useSignIn: () => ({ signIn: mockSignIn }) }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn() } }));
jest.mock('@/components/auth/google-button', () => ({ GoogleButton: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

const ok = { error: null };

beforeEach(() => {
  jest.clearAllMocks();
  mockSignIn.status = null;
  mockSignIn.supportedSecondFactors = [];
  mockSignIn.finalize.mockResolvedValue(ok);
  mockSignIn.reset.mockResolvedValue(undefined);
  mockSignIn.mfa.sendEmailCode.mockResolvedValue(ok);
});

/** Signs in with a password; Clerk answers with `status`. */
async function signInWithPassword(status: string, secondFactors: Factor[] = []) {
  mockSignIn.password.mockImplementation(async () => {
    mockSignIn.status = status;
    mockSignIn.supportedSecondFactors = secondFactors;
    return ok;
  });
  await render(<SignInScreen />);
  await fireEvent.changeText(screen.getByPlaceholderText('you@ufl.edu'), ' gator@ufl.edu ');
  // The password field has no placeholder; once the email is filled it's the only empty input.
  await fireEvent.changeText(screen.getByDisplayValue(''), 'correct-horse');
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
}

async function enterCode(code: string) {
  await fireEvent.changeText(screen.getByPlaceholderText('123456'), code);
  await fireEvent.press(screen.getByText('Verify'));
}

it('finalizes straight away when Clerk trusts the device', async () => {
  await signInWithPassword('complete');

  await waitFor(() => expect(mockSignIn.finalize).toHaveBeenCalled());
  expect(mockSignIn.password).toHaveBeenCalledWith({ emailAddress: 'gator@ufl.edu', password: 'correct-horse' });
  expect(mockSignIn.mfa.sendEmailCode).not.toHaveBeenCalled();
});

describe('new device (Device Trust)', () => {
  it('emails a code, verifies it, then finalizes', async () => {
    await signInWithPassword('needs_client_trust', [{ strategy: 'email_code' }]);

    expect(await screen.findByText(/New device: we sent a code to gator@ufl.edu/)).toBeTruthy();
    expect(mockSignIn.mfa.sendEmailCode).toHaveBeenCalledTimes(1);
    expect(mockSignIn.finalize).not.toHaveBeenCalled();

    mockSignIn.mfa.verifyEmailCode.mockImplementation(async () => {
      mockSignIn.status = 'complete';
      return ok;
    });
    await enterCode('123456');

    await waitFor(() => expect(mockSignIn.finalize).toHaveBeenCalled());
    expect(mockSignIn.mfa.verifyEmailCode).toHaveBeenCalledWith({ code: '123456' });
  });

  it('shows an error for a wrong code and does not finalize', async () => {
    await signInWithPassword('needs_client_trust', [{ strategy: 'email_code' }]);
    await screen.findByText(/New device/);

    mockSignIn.mfa.verifyEmailCode.mockResolvedValue({ error: { code: 'form_code_incorrect' } });
    await enterCode('000000');

    expect(await screen.findByText("That code isn't right. Check the email and try again.")).toBeTruthy();
    expect(mockSignIn.finalize).not.toHaveBeenCalled();
  });

  it('resends the code', async () => {
    await signInWithPassword('needs_client_trust', [{ strategy: 'email_code' }]);
    await screen.findByText(/New device/);

    await fireEvent.press(screen.getByText('Resend code'));

    await waitFor(() => expect(mockSignIn.mfa.sendEmailCode).toHaveBeenCalledTimes(2));
  });

  it('cancel goes back to the password form and resets the sign-in', async () => {
    await signInWithPassword('needs_client_trust', [{ strategy: 'email_code' }]);
    await screen.findByText(/New device/);

    await fireEvent.press(screen.getByText('Cancel'));

    expect(screen.getByText('Forgot password?')).toBeTruthy();
    expect(mockSignIn.reset).toHaveBeenCalled();
  });

  it('also handles email-code MFA (needs_second_factor)', async () => {
    await signInWithPassword('needs_second_factor', [{ strategy: 'email_code' }]);

    expect(await screen.findByText(/New device/)).toBeTruthy();
    expect(mockSignIn.mfa.sendEmailCode).toHaveBeenCalled();
  });

  it('explains a second factor the app cannot do (authenticator app)', async () => {
    await signInWithPassword('needs_second_factor', [{ strategy: 'totp' }]);

    expect(await screen.findByText(/two-step verification/)).toBeTruthy();
    expect(mockSignIn.mfa.sendEmailCode).not.toHaveBeenCalled();
    expect(mockSignIn.finalize).not.toHaveBeenCalled();
  });
});
