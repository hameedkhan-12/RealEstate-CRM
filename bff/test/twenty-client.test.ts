import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterEach, describe, expect, it } from 'vitest';

import { loadConfig } from '../src/config/config.js';
import { TwentyClient } from '../src/twenty/twenty.client.js';

let server: Server | undefined;
afterEach(() => server?.close());

const fails = (message: string, code: string) => ({ errors: [{ message, extensions: { code } }] });
const roles = (universalIdentifier: string) => ({
  data: { currentUser: { workspaceMember: {
    id: 'm1', name: { firstName: 'Test', lastName: 'Agent' },
    roles: [{ universalIdentifier, canUpdateAllSettings: false }],
  } } },
});
const step1 = { data: { getLoginTokenFromCredentials: { loginToken: { token: 't1' } } } };
const step2 = { data: { getAuthTokensFromLoginToken: { tokens: { accessOrWorkspaceAgnosticToken: { token: 't2' } } } } };
const AGENT = '039bb981-1da0-4cdf-a561-cbfe9ce2a610';

// Answers each request with the next reply and records the requests.
const clientWith = async (...replies: unknown[]) => {
  const requests: IncomingMessage[] = [];
  server = createServer((request, response) => {
    requests.push(request);
    request.resume().on('end', () => response.end(JSON.stringify(replies.shift())));
  });
  await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const client = new TwentyClient(loadConfig({ DATABASE_URL: 'x', TWENTY_URL: url, TWENTY_API_KEY: 'key' }));
  return { client, requests };
};
const code = (promise: Promise<unknown>) =>
  promise.then(() => null, (e) => e.getResponse?.().code ?? e.kind);

describe('signing in to Twenty', () => {
  it('sends no Origin header and never the API key', async () => {
    const { client, requests } = await clientWith(step1, step2, roles(AGENT));
    expect(await client.login('a@example.com', 'pw')).toEqual({ id: 'm1', name: 'Test Agent', role: 'AGENT' });
    // Twenty rejects sign-ins whose Origin differs from the address used.
    expect(requests.map((r) => r.headers.origin)).toEqual([undefined, undefined, undefined]);
    expect(requests.map((r) => r.headers.authorization)).toEqual([undefined, undefined, 'Bearer t2']);
  });

  it('blames the password only when the password was refused', async () => {
    const wrong = await clientWith(fails('Wrong password', 'FORBIDDEN'));
    expect(await code(wrong.client.login('a@example.com', 'pw'))).toBe('WRONG_LOGIN');
    server!.close();
    const later = await clientWith(step1, fails('Request origin is not allowed', 'FORBIDDEN'));
    expect(await code(later.client.login('a@example.com', 'pw'))).toBe('refused');
  });

  it('keeps out roles without access to the app', async () => {
    const { client } = await clientWith(step1, step2, roles('9aef4476-cb97-4867-b58a-192d19a01ee0'));
    expect(await code(client.login('a@example.com', 'pw'))).toBe('NO_ACCESS');
  });
});

describe('two-factor sign-in', () => {
  const needed = fails('Two factor authentication verification required', 'FORBIDDEN');
  (needed.errors[0]!.extensions as Record<string, string>).subCode = 'TWO_FACTOR_AUTHENTICATION_VERIFICATION_REQUIRED';
  const otp = { data: { getAuthTokensFromOTP: step2.data.getAuthTokensFromLoginToken } };

  it('asks for the code, then accepts it', async () => {
    const first = await clientWith(step1, needed);
    expect(await code(first.client.login('a@example.com', 'pw'))).toBe('TWO_FACTOR');
    server!.close();
    const { client } = await clientWith(step1, needed, otp, roles(AGENT));
    expect((await client.login('a@example.com', 'pw', '123456')).id).toBe('m1');
  });

  it('counts a wrong code like a wrong password', async () => {
    const { client } = await clientWith(step1, needed, fails('Invalid OTP', 'FORBIDDEN'));
    const error = await client.login('a@example.com', 'pw', '000000').catch((e) => e);
    expect(error.getResponse().code).toBe('WRONG_CODE');
    expect(error.getStatus()).toBe(401);
  });
});
