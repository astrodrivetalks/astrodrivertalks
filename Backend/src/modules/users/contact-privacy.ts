import type { Request } from 'express';

/** An astrologer's account email and mobile are also their private contact details, so only a Super Admin may see them. */
export const CONTACT_FIELDS = ['email', 'mobile'];
const isPlain = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;

/** Removes the contact details of astrologer accounts, also populated ones. The account must be loaded with its userType. */
export function hideAstrologerContact<T>(req: Request, data: T): T {
  if (req.auth!.userType === 'super_admin') return data;
  const clean = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(clean);
    if (!isPlain(v)) return v; // ids and dates
    const hidden = v.userType === 'astrologer';
    return Object.fromEntries(Object.entries(v).filter(([k]) => !(hidden && CONTACT_FIELDS.includes(k))).map(([k, x]) => [k, clean(x)]));
  };
  return clean(data) as T;
}

/** Search condition for one account field. Finding an astrologer by email or mobile would give the value away. */
export const accountSearch = (req: Request) => (field: string, rx: RegExp): Record<string, unknown> =>
  (CONTACT_FIELDS.includes(field) && req.auth!.userType !== 'super_admin' ? { [field]: rx, userType: { $ne: 'astrologer' } } : { [field]: rx });
