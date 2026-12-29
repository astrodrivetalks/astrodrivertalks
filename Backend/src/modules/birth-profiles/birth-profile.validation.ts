import { z } from 'zod';
import { RELATIONSHIPS } from './birth-profile.model.js';

const isValidTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const base = z.object({
  profileName: z.string().trim().min(1).max(80),
  relationship: z.enum(RELATIONSHIPS).default('self'),
  birthDetails: z.object({
    dateOfBirth: z.iso.date(),
    localTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Use HH:mm or HH:mm:ss').optional(),
    timeZone: z.string().refine(isValidTimeZone, 'Invalid IANA time zone').optional(),
    timeAccuracy: z.enum(['known', 'approximate', 'unknown']).default('known'),
    gender: z.enum(['male', 'female', 'other', 'undisclosed']).default('undisclosed'),
  }),
  birthPlace: z.object({
    countryCode: z.string().length(2).toUpperCase().optional(),
    state: z.string().max(100).optional(),
    city: z.string().trim().min(1).max(100),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  }),
  preferences: z
    .object({
      astrologySystem: z.enum(['vedic', 'western']).default('vedic'),
      chartStyle: z.enum(['south_indian', 'north_indian', 'east_indian', 'western']).default('south_indian'),
      ayanamsa: z.string().default('lahiri'),
      language: z.string().min(2).max(8).default('ta'),
    })
    .optional(),
  isDefault: z.boolean().default(false),
  shareInBookings: z.boolean().optional(),
});

export const createBirthProfileSchema = base.refine(
  (v) => v.birthDetails.timeAccuracy === 'unknown' || !!v.birthDetails.localTime,
  { message: 'localTime is required unless timeAccuracy is unknown', path: ['birthDetails', 'localTime'] },
);
/** Without the defaults: a field that isn't sent stays as it is. */
export const updateBirthProfileSchema = base.extend({ relationship: z.enum(RELATIONSHIPS), isDefault: z.boolean() }).partial();
export const idParams = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id') });

export type CreateBirthProfileInput = z.infer<typeof createBirthProfileSchema>;
export type UpdateBirthProfileInput = z.infer<typeof updateBirthProfileSchema>;
