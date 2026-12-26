import { Router } from 'express';
import { limiter } from '../../shared/middleware/rateLimit.js';
import * as ctrl from './auth.controller.js';
import { authenticate } from './auth.middleware.js';
import { validate } from '../../shared/middleware/validate.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { emailOtpSendSchema, emailOtpVerifySchema, firebaseSignInSchema, loginSchema, mfaVerifySchema, phoneOtpSendSchema, phoneOtpVerifySchema, refreshSchema, registerSchema } from './auth.validation.js';

const authLimiter = limiter(15, 20);

// Sending codes costs money and can be abused, so it has a tighter per-IP limit (per-address limits live in the service).
const otpSendLimiter = limiter(15, 10);

export const authRouter = Router();
authRouter.post('/register', authLimiter, validate({ body: registerSchema }), asyncHandler(ctrl.register));
authRouter.post('/login', authLimiter, validate({ body: loginSchema }), asyncHandler(ctrl.login));
authRouter.post('/refresh', authLimiter, validate({ body: refreshSchema }), asyncHandler(ctrl.refresh));
authRouter.get('/otp/config', ctrl.otpConfig);
authRouter.post('/otp/email/send', otpSendLimiter, validate({ body: emailOtpSendSchema }), asyncHandler(ctrl.sendEmailOtp));
authRouter.post('/otp/email/verify', authLimiter, validate({ body: emailOtpVerifySchema }), asyncHandler(ctrl.verifyEmailOtp));
authRouter.post('/otp/phone/send', otpSendLimiter, validate({ body: phoneOtpSendSchema }), asyncHandler(ctrl.sendPhoneOtp));
authRouter.post('/otp/phone/verify', authLimiter, validate({ body: phoneOtpVerifySchema }), asyncHandler(ctrl.verifyPhoneOtp));
authRouter.post('/firebase', authLimiter, validate({ body: firebaseSignInSchema }), asyncHandler(ctrl.firebaseSignIn));
authRouter.post('/mfa/verify', authLimiter, validate({ body: mfaVerifySchema }), asyncHandler(ctrl.verifyMfa));
authRouter.post('/logout', asyncHandler(ctrl.logout));
authRouter.get('/me', authenticate, asyncHandler(ctrl.me));
