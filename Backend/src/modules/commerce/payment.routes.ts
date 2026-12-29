import { Router, type Request } from 'express';
import { z } from 'zod';
import { AppError } from '../../shared/errors/AppError.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { validRazorpayWebhook } from './razorpay.js';
import { confirmFromWebhook } from './recharge.service.js';
import { validStripeWebhook } from './stripe.js';

/** Called by payment providers, not by our apps: no sign-in, the signature proves who sent it. */
export const paymentRouter = Router();

function assertSigned(req: Request, header: string, valid: (body: Buffer, signature: string) => boolean) {
  const { rawBody } = req as { rawBody?: Buffer };
  if (!rawBody || !valid(rawBody, req.header(header) ?? '')) throw AppError.unauthorized('Invalid signature');
}

const razorpayEvent = z.object({ event: z.string(), payload: z.object({ payment: z.object({ entity: z.object({ order_id: z.string().nullish() }) }).optional() }).optional() });
paymentRouter.post('/razorpay/webhook', asyncHandler(async (req, res) => {
  assertSigned(req, 'x-razorpay-signature', validRazorpayWebhook);
  const { event, payload } = razorpayEvent.parse(req.body);
  if (['payment.authorized', 'payment.captured', 'order.paid'].includes(event)) await confirmFromWebhook(req.tenant!.id, 'razorpay', payload?.payment?.entity.order_id);
  res.json({ success: true });
}));

const stripeEvent = z.object({ type: z.string(), data: z.object({ object: z.object({ id: z.string().optional() }) }) });
paymentRouter.post('/stripe/webhook', asyncHandler(async (req, res) => {
  assertSigned(req, 'stripe-signature', validStripeWebhook);
  const { type, data } = stripeEvent.parse(req.body);
  if (type === 'checkout.session.completed') await confirmFromWebhook(req.tenant!.id, 'stripe', data.object.id);
  res.json({ success: true });
}));
