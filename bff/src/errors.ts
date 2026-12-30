import { HttpException } from '@nestjs/common';

// Every error the app shows has a stable code and a sentence for the agent.
const fail = (status: number, code: string, message: string) =>
  new HttpException({ code, message }, status);

export const errors = {
  invalid: (message: string) => fail(400, 'INVALID', message),
  signedOut: () => fail(401, 'SIGNED_OUT', 'Please sign in again.'),
  wrongLogin: () => fail(401, 'WRONG_LOGIN', 'Wrong email or password.'),
  noAccess: () =>
    fail(403, 'NO_ACCESS', 'Your Twenty role has no access to the sales app. Ask your admin.'),
  twoFactor: () =>
    fail(403, 'TWO_FACTOR', 'Enter the 6-digit code from your authenticator app.'),
  twoFactorSetup: () =>
    fail(403, 'TWO_FACTOR_SETUP', 'Your company requires two-factor sign-in. Sign in to Twenty once to set it up.'),
  wrongCode: () => fail(401, 'WRONG_CODE', 'Wrong or expired code. Try the newest one.'),
  forbidden: (message = 'You are not allowed to do that.') => fail(403, 'FORBIDDEN', message),
  notFound: (what: string) => fail(404, 'NOT_FOUND', `${what} not found.`),
  unitTaken: () => fail(409, 'UNIT_TAKEN', 'Another agent already has this unit.'),
  unitUnavailable: () => fail(409, 'UNIT_UNAVAILABLE', 'This unit is not available.'),
  holdLimit: (max: number) =>
    fail(409, 'HOLD_LIMIT', `You already have ${max} units on hold. Release one first.`),
  holdExpired: () => fail(409, 'HOLD_EXPIRED', 'This hold has expired. Hold the unit again.'),
  wrongState: (message: string) => fail(409, 'WRONG_STATE', message),
  leadExists: (message: string) => fail(409, 'LEAD_EXISTS', message),
  leadNotMoved: () =>
    fail(502, 'LEAD_NOT_MOVED', "The visit was saved, but the lead's stage was not updated. Save again, or change the stage in Leads."),
  tooManyLogins: () =>
    fail(429, 'TOO_MANY_LOGINS', 'Too many failed sign-ins. Try again in 15 minutes.'),
  twentyDown: () =>
    fail(502, 'TWENTY_DOWN', 'The CRM is not responding. Nothing was changed; try again.'),
};
