import type { z } from 'zod';

import { errors } from './errors.js';

export const parse = <S extends z.ZodType>(schema: S, value: unknown): z.output<S> => {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const issue = result.error.issues[0]!;
  const field = issue.path.join('.');
  throw errors.invalid(field ? `${field}: ${issue.message}` : issue.message);
};
