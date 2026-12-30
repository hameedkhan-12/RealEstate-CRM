import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { z } from 'zod';

import { errors } from './errors.js';

export const parse = <S extends z.ZodType>(schema: S, value: unknown): z.output<S> => {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const issue = result.error.issues[0]!;
  const field = issue.path.join('.');
  throw errors.invalid(field ? `${field}: ${issue.message}` : issue.message);
};

// Whole rupees. The cap keeps rupees x 1,000,000 exact in JavaScript numbers.
export const rupees = z.number().int('Use whole rupees').positive().max(9_000_000_000);
export const reason = z.object({ reason: z.string().trim().min(3, 'Give a reason').max(500) });

// Local numbers (0300 1234567) become +923001234567. Checked here because
// Twenty refuses invalid numbers, which would keep a booking from reaching it.
export const phone = z.string().max(40).transform((value, context) => {
  const number = parsePhoneNumberFromString(value, 'PK');
  if (number?.isValid()) return number.number as string;
  context.addIssue({ code: 'custom', message: 'Enter a valid phone number' });
  return z.NEVER;
});
