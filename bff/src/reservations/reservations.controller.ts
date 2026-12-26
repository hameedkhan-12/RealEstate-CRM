import { Body, Controller, Get, HttpCode, Inject, Param, Post } from '@nestjs/common';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { z } from 'zod';

import { Me } from '../auth/auth.http.js';
import type { Member } from '../twenty/types.js';
import { parse } from '../validate.js';
import { ReservationsService } from './reservations.service.js';

const id = z.uuid();
// Whole rupees. The cap keeps rupees x 1,000,000 exact in JavaScript numbers.
const rupees = z.number().int('Use whole rupees').positive().max(9_000_000_000);

// Local numbers (0300 1234567) become +923001234567. Checked here because
// Twenty refuses invalid numbers, which would keep the booking from reaching it.
const phone = z.string().max(40).transform((value, context) => {
  const number = parsePhoneNumberFromString(value, 'PK');
  if (number?.isValid()) return number.number as string;
  context.addIssue({ code: 'custom', message: 'Enter a valid phone number' });
  return z.NEVER;
});

const hold = z.object({ unitId: id });
const book = z.object({
  buyerName: z.string().trim().min(2).max(120),
  buyerPhone: phone,
  tokenAmount: rupees,
  totalPrice: rupees,
  leadId: id.optional(),
});
const cancel = z.object({ reason: z.string().trim().min(3, 'Give a reason').max(500) });

@Controller('api/reservations')
export class ReservationsController {
  constructor(@Inject(ReservationsService) private readonly reservations: ReservationsService) {}

  @Get()
  list(@Me() me: Member) {
    return this.reservations.list(me);
  }

  @Post()
  @HttpCode(200)
  hold(@Me() me: Member, @Body() body: unknown) {
    return this.reservations.hold(me, parse(hold, body).unitId);
  }

  @Post(':id/book')
  @HttpCode(200)
  book(@Me() me: Member, @Param('id') rid: string, @Body() body: unknown) {
    return this.reservations.book(me, parse(id, rid), parse(book, body));
  }

  @Post(':id/release')
  @HttpCode(200)
  release(@Me() me: Member, @Param('id') rid: string) {
    return this.reservations.release(me, parse(id, rid));
  }

  @Post(':id/confirm')
  @HttpCode(200)
  confirm(@Me() me: Member, @Param('id') rid: string) {
    return this.reservations.confirm(me, parse(id, rid));
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@Me() me: Member, @Param('id') rid: string, @Body() body: unknown) {
    return this.reservations.cancel(me, parse(id, rid), parse(cancel, body).reason);
  }
}
