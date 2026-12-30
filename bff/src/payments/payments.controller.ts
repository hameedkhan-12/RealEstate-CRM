import { Body, Controller, Get, HttpCode, Inject, Param, Post, Put } from '@nestjs/common';
import { z } from 'zod';

import { Me } from '../auth/auth.http.js';
import { today } from '../time.js';
import type { Member } from '../twenty/types.js';
import { parse, reason, rupees } from '../validate.js';
import { METHODS, PaymentsService } from './payments.service.js';

const id = z.uuid();
const plan = z.object({
  installments: z.array(z.object({
    label: z.string().trim().min(1).max(60), dueOn: z.iso.date(), amount: rupees,
  })).min(1).max(120),
});
const payment = z.object({
  // Chosen by the app, so sending the same form twice records one payment.
  id,
  amount: rupees,
  paidOn: z.iso.date().refine((day) => day <= today(), 'The payment date is in the future'),
  method: z.enum(METHODS),
  reference: z.string().trim().max(100).default(''),
});

@Controller('api/reservations/:id')
export class PaymentsController {
  constructor(@Inject(PaymentsService) private readonly payments: PaymentsService) {}

  @Get('payments')
  statement(@Me() me: Member, @Param('id') rid: string) {
    return this.payments.statement(me, parse(id, rid));
  }

  @Put('plan')
  setPlan(@Me() me: Member, @Param('id') rid: string, @Body() body: unknown) {
    return this.payments.setPlan(me, parse(id, rid), parse(plan, body).installments);
  }

  @Post('payments')
  @HttpCode(200)
  record(@Me() me: Member, @Param('id') rid: string, @Body() body: unknown) {
    return this.payments.record(me, parse(id, rid), parse(payment, body));
  }

  @Post('payments/:paymentId/void')
  @HttpCode(200)
  void(@Me() me: Member, @Param('id') rid: string, @Param('paymentId') pid: string, @Body() body: unknown) {
    return this.payments.void(me, parse(id, rid), parse(id, pid), parse(reason, body).reason);
  }
}
