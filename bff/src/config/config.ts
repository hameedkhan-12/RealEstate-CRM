import { z } from 'zod';

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');

const schema = z.object({
  PORT: z.coerce.number().int().default(4000),
  DATABASE_URL: z.string().min(1),
  // Where the BFF reaches Twenty. In Docker: http://server:3000.
  TWENTY_URL: z.string().url(),
  // Twenty's own SERVER_URL, used as the login origin. Defaults to TWENTY_URL.
  TWENTY_PUBLIC_URL: z.string().url().optional(),
  // API key with the "BFF Service" role.
  TWENTY_API_KEY: z.string().min(1),
  SESSION_HOURS: z.coerce.number().positive().default(12),
  // Browsers drop Secure cookies on plain http, so local testing needs false.
  COOKIE_SECURE: bool.default(true),
  // Number of reverse proxies in front of the BFF (for real client IPs).
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  // Booking rules
  HOLD_HOURS: z.coerce.number().positive().default(24),
  MAX_HOLDS_PER_AGENT: z.coerce.number().int().positive().default(3),
  // Phone notifications. Make a pair with: node dist/vapid.js. Empty = off.
  VAPID_PUBLIC_KEY: z.string().default(''),
  VAPID_PRIVATE_KEY: z.string().default(''),
  // A mailto: or https: address where push services can reach the operator.
  VAPID_SUBJECT: z.string().regex(/^(mailto:|https:)/).or(z.literal('')).default(''),
  // Built mobile app to serve; empty = API only.
  STATIC_DIR: z.string().default(''),
}).refine(
  (c) => [c.VAPID_PUBLIC_KEY, c.VAPID_PRIVATE_KEY, c.VAPID_SUBJECT].filter(Boolean).length % 3 === 0,
  { path: ['VAPID_PUBLIC_KEY'], message: 'set all three VAPID settings, or none' },
);

export type Config = z.infer<typeof schema>;
export const CONFIG = Symbol('CONFIG');

export const loadConfig = (env: NodeJS.ProcessEnv): Config => {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    // Names and reasons only: values may be secrets.
    const problems = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid configuration:\n${problems.join('\n')}`);
  }
  return parsed.data;
};
