import type { Request } from 'express';
import type { Types } from 'mongoose';
import { isProduction } from '../../config/environment.js';
import { AppError } from '../../shared/errors/AppError.js';
import { PaymentProviderModel } from './commerce.models.js';
import { KEYS_REFUSED, REFUSED, type Environment, type Gateway, type Provider } from './gateway.js';
import { razorpay } from './razorpay.js';
import { stripe } from './stripe.js';

const GATEWAYS: Record<string, Gateway | undefined> = { razorpay, stripe };
export const gateway = (provider: string) => GATEWAYS[provider]!;

export interface PaymentOption { provider: Provider; environment: Environment; methods: string[] }
/** demo: payments are simulated (development only). off: no provider can take payments now. */
export interface Payments { state: 'on' | 'demo' | 'off'; options: PaymentOption[] }

/** The providers customers can pay with, the default first: the active one with the lowest priority number (Admin → Payment providers). */
export async function payments(tenantId: Types.ObjectId): Promise<Payments> {
  const rows = await PaymentProviderModel.find({ tenantId, status: 'active', currencies: 'INR' }).sort({ priority: 1, createdAt: 1 }).lean();
  const options = rows.filter((p, i) => GATEWAYS[p.provider]?.ready(p.environment) && rows.findIndex((x) => x.provider === p.provider) === i)
    .map((p) => ({ provider: p.provider as Provider, environment: p.environment, methods: p.methods }));
  return { state: options.length ? 'on' : !rows.length && !isProduction ? 'demo' : 'off', options };
}

export const supportsRefunds = async (tenantId: Types.ObjectId, provider: Provider) => !(await PaymentProviderModel.exists({ tenantId, provider, supportsRefunds: false }));

/** Admin → Payment providers: checks the connection on every save, stores the result as `health`, and refuses to activate a provider that can't work. */
export async function checkProvider(data: Record<string, unknown>, req: Request): Promise<Record<string, unknown>> {
  const prev = req.params.id ? await PaymentProviderModel.findOne({ _id: req.params.id, tenantId: req.tenant!.id }).lean() : null;
  const { provider, environment = 'sandbox', status = 'draft', currencies = [] } = { ...prev, ...data } as { provider: string; environment?: Environment; status?: string; currencies?: string[] };
  const active = status === 'active';
  const g = GATEWAYS[provider];
  const fail = (field: string, message: string) => AppError.badRequest(message, { [field]: [message] });
  if (!g) {
    if (active) throw fail('status', 'This provider is not built in yet. Only Razorpay and Stripe can be active.');
    return { ...data, health: 'unknown' };
  }
  if (active && !currencies.includes('INR')) throw fail('currencies', 'Add INR: customer wallets are in rupees.');
  if (!g.ready(environment)) {
    if (active) throw fail('status', `Set ${g.settings(environment)} in the backend’s settings first.`);
    return { ...data, health: 'unknown' };
  }
  try { await g.ping(environment); return { ...data, health: 'healthy' }; }
  catch (err) {
    if (active && err instanceof AppError && [KEYS_REFUSED, REFUSED].includes(err.code)) throw fail('status', 'The provider did not accept the keys. Check them in the backend’s settings.');
    return { ...data, health: 'down' };
  }
}
