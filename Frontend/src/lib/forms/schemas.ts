// Yup schemas for the website's forms. They mirror the API's own rules (Backend/src/**/*.validation.ts and routes),
// so mistakes are caught before a request is sent; the API still validates everything.
import * as yup from 'yup';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const E164 = /^\+[1-9]\d{7,14}$/;
const t = () => yup.string().trim();

/** Email, E.164 mobile, or a 10-digit Indian mobile (sign-in adds +91). */
const isIdentifier = (v = '') => {
  const s = v.trim().replace(/[\s-]/g, '');
  return EMAIL.test(s) || E164.test(s) || /^0?\d{10}$/.test(s);
};

export const loginSchema = yup.object({
  identifier: t().required('Enter your email or mobile number.').test('identifier', 'Enter a valid email or mobile number.', isIdentifier),
  password: yup.string().required('Enter your password.'),
});

export const passwordRule = yup.string()
  .min(8, 'At least 8 characters.').max(128, 'At most 128 characters.')
  .matches(/[A-Za-z]/, 'Include at least one letter.').matches(/\d/, 'Include at least one number.');

export const registerSchema = yup.object({
  name: t().required('Enter your name.').min(2, 'Enter your full name.').max(100, 'At most 100 characters.'),
  email: t().matches(EMAIL, { message: 'Enter a valid email address.', excludeEmptyString: true })
    .test('email-or-mobile', 'Enter an email or a mobile number.', function (v) { return !!v || !!this.parent.mobile; }),
  mobile: t().transform((v) => v.replace(/[\s-]/g, ''))
    .matches(E164, { message: 'Use international format, e.g. +919876543210.', excludeEmptyString: true }),
  password: passwordRule.required('Choose a password.'),
});

export const otpEnterSchema = (method: 'phone' | 'email', askName: boolean) => yup.object({
  name: askName ? t().required('Enter your name.').min(2, 'Enter your full name.').max(100) : t(),
  phone: method === 'phone' ? t().required('Enter your mobile number.').test('digits', 'Enter a valid mobile number.', (v = '') => /^\d{6,14}$/.test(v.replace(/\D/g, '').replace(/^0+/, ''))) : t(),
  email: method === 'email' ? t().required('Enter your email.').matches(EMAIL, 'Enter a valid email address.') : t(),
});
export const otpCodeSchema = (needName: boolean, needCode: boolean) => yup.object({
  name: needName ? t().required('Enter your name to create your account.').min(2, 'Enter your full name.').max(100) : t(),
  code: needCode ? t().required('Enter the 6-digit code.').matches(/^\d{6}$/, 'The code has 6 digits.') : t(),
});

export const mfaCodeSchema = yup.object({ code: t().required('Enter the 6-digit code.').matches(/^\d{6}$/, 'The code has 6 digits.') });
export const recoveryCodeSchema = yup.object({ code: t().required('Enter a recovery code.').matches(/^[A-Za-z2-7]{5}-?[A-Za-z2-7]{5}$/, 'Recovery codes look like ABCDE-FGH23.') });

const today = () => new Date().toISOString().slice(0, 10);
export const birthProfileSchema = yup.object({
  profileName: t().required('Give this profile a name.').max(80, 'At most 80 characters.'),
  relationship: t().required(),
  gender: t().required(),
  isDefault: yup.boolean(),
  dateOfBirth: t().required('Enter the date of birth.')
    .test('past', 'The date of birth can’t be in the future.', (v) => !v || v <= today())
    .test('range', 'Enter a date after 1900.', (v) => !v || v >= '1900-01-01'),
  timeAccuracy: yup.string().oneOf(['known', 'approximate', 'unknown']).required(),
  localTime: t().when('timeAccuracy', {
    is: 'unknown', then: (s) => s,
    otherwise: (s) => s.required('Enter the birth time, or choose “I don’t know”.').matches(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM.'),
  }),
  timeZone: t().required('Enter the time zone, e.g. Asia/Kolkata.').test('tz', 'Unknown time zone, e.g. Asia/Kolkata.', (v) => {
    try { new Intl.DateTimeFormat('en', { timeZone: v }); return true; } catch { return false; }
  }),
  city: t().required('Enter the place of birth.').max(100),
  state: t().max(100),
  countryCode: t().required('Enter the country code.').matches(/^[A-Za-z]{2}$/, 'Two letters, e.g. IN.'),
  latitude: t().required('Pick a city from the list, or enter the latitude.')
    .test('lat', 'Latitude is between -90 and 90.', (v) => !v || (Number.isFinite(Number(v)) && Math.abs(Number(v)) <= 90)),
  longitude: t().required('Enter the longitude.')
    .test('lng', 'Longitude is between -180 and 180.', (v) => !v || (Number.isFinite(Number(v)) && Math.abs(Number(v)) <= 180)),
  astrologySystem: t(), chartStyle: t(), language: t(),
});

/** The short form for one person, in the booking form. */
export const personSchema = birthProfileSchema.pick(['dateOfBirth', 'city']).shape({
  profileName: t().required('Enter the name.').max(80, 'At most 80 characters.'),
  relationship: t().required('Choose the relationship.'),
  localTime: t().matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Use HH:MM.', excludeEmptyString: true }),
});

export const ticketSchema = yup.object({
  subject: t().required('Add a short subject.').min(3, 'At least 3 characters.').max(140, 'At most 140 characters.'),
  category: t(),
  body: t().required('Tell us what happened.').min(5, 'Tell us a little more.').max(4000, 'At most 4,000 characters.'),
});
export const replySchema = yup.object({ body: t().required('Write a message.').max(4000, 'At most 4,000 characters.') });

export const rechargeSchema = yup.object({
  amount: yup.number().typeError('Enter an amount.').required('Enter an amount.').integer('Whole rupees only.')
    .min(1, 'At least ₹1.').max(100000, 'At most ₹1,00,000 at a time.'),
  promoCode: t().max(30).matches(/^[A-Za-z0-9_-]*$/, 'Letters, numbers, - and _ only.'),
});

export const bookingSchema = (minScheduleAt: string) => yup.object({
  type: t().required('Choose chat, call or video.'),
  mode: yup.string().oneOf(['instant', 'scheduled']).required(),
  scheduledAt: t().when('mode', {
    is: 'scheduled',
    then: (s) => s.required('Choose a date and time.').test('future', 'Choose a time at least a few minutes from now.', (v) => !v || v >= minScheduleAt),
  }),
  durationMinutes: yup.number().required().min(5).max(120),
  notes: t().max(1000, 'At most 1,000 characters.'),
});

export const cancelSchema = yup.object({ reason: t().max(300, 'At most 300 characters.') });
export const reviewSchema = yup.object({
  rating: yup.number().min(1, 'Choose a rating.').max(5).required('Choose a rating.'),
  comment: t().max(1000, 'At most 1,000 characters.'),
});

export const adminReplySchema = yup.object({ body: t().required('Write a reply first.').max(4000, 'At most 4,000 characters.') });

export const roleSchema = (isNew: boolean) => yup.object({
  name: t().required('Enter a role name.').min(2, 'At least 2 characters.').max(80, 'At most 80 characters.'),
  code: isNew ? t().required('Enter a code.').min(2, 'At least 2 characters.').max(40, 'At most 40 characters.').matches(/^[A-Z0-9_-]+$/, 'Letters, numbers, - and _ only.') : t(),
  description: t().max(300, 'At most 300 characters.'),
});

export const astrologerProfileSchema = yup.object({
  headline: t().max(140, 'At most 140 characters.'),
  bio: t().max(4000, 'At most 4,000 characters.'),
  city: t().max(80, 'At most 80 characters.'),
  experienceYears: t().matches(/^\d{1,2}$/, { message: 'Enter whole years, 0 to 80.', excludeEmptyString: true }).test('max', 'Enter whole years, 0 to 80.', (v) => !v || Number(v) <= 80),
  languages: yup.array(yup.string().required()).min(1, 'Choose at least one language.'),
  specializations: yup.array(yup.string().required()).min(1, 'Choose at least one.'),
});

export { yup };
