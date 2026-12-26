import type { Request, Response } from 'express';
import * as authService from './auth.service.js';
import * as mfaService from './mfa.service.js';
import * as otpService from './otp.service.js';
import { isFirebaseConfigured } from '../../config/firebase.js';
import { mailDelivery } from '../../shared/mail/mailer.js';
import { isSmsConfigured } from '../../shared/sms/sms.js';
import { UserModel } from '../users/user.model.js';
import { maskContact } from '../audit/audit.diff.js';
import { AppError } from '../../shared/errors/AppError.js';
import { verifyAccessToken } from './token.service.js';
import { ACCESS_COOKIE, REFRESH_COOKIE, assertWebHeader, clearSessionCookies, isWebClient, readCookie, sendSession, sendSignIn, setSessionCookies } from './cookies.js';

const meta = (req: Request) => ({
  ip: req.ip,
  userAgent: req.header('user-agent'),
  platform: (req.body?.platform ?? 'web') as 'web',
});

export async function register(req: Request, res: Response) {
  sendSession(req, res, 201, await authService.register(req.tenant!.id, req.body, meta(req)));
}

export async function login(req: Request, res: Response) {
  req.audit = { label: maskContact(req.body.identifier) }; // who was tried, if the sign-in fails
  const user = await authService.login(req.tenant!.id, req.body);
  sendSignIn(req, res, await mfaService.completeSignIn(user, meta(req)));
}

export async function refresh(req: Request, res: Response) {
  let token: string | undefined = req.body?.refreshToken;
  const fromCookie = !token;
  if (fromCookie) {
    assertWebHeader(req);
    token = readCookie(req, REFRESH_COOKIE);
  }
  if (!token) throw AppError.unauthorized('No session');
  try {
    const tokens = await authService.refresh(req.tenant!.id, token, meta(req));
    if (fromCookie) {
      setSessionCookies(res, tokens);
      return res.json({ success: true, data: { session: { expiresIn: tokens.expiresIn } } });
    }
    res.json({ success: true, data: { tokens } });
  } catch (err) {
    if (fromCookie) clearSessionCookies(res);
    throw err;
  }
}

export async function logout(req: Request, res: Response) {
  // Revokes the session from a Bearer access token, or from a refresh token (body, or the web cookie) when
  // the access token has already expired.
  const bearer = req.header('authorization')?.startsWith('Bearer ') ? req.header('authorization')!.slice(7) : undefined;
  const bodyRefresh: string | undefined = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined;
  const cookieAccess = bearer ? undefined : readCookie(req, ACCESS_COOKIE);
  const cookieRefresh = bodyRefresh ? undefined : readCookie(req, REFRESH_COOKIE);
  if (cookieAccess || cookieRefresh) assertWebHeader(req);
  const access = bearer ?? cookieAccess;
  const refresh = bodyRefresh ?? cookieRefresh;
  let sessionId: string | undefined;
  if (access) { try { const auth = verifyAccessToken(access); sessionId = auth.sessionId; req.audit = { auth, resourceId: auth.userId }; } catch { /* expired: fall back to refresh */ } }
  if (sessionId) await authService.logout(req.tenant!.id, sessionId);
  else if (refresh) await authService.logoutByRefreshToken(req.tenant!.id, refresh);
  else if (!isWebClient(req)) throw AppError.unauthorized();
  clearSessionCookies(res);
  res.status(204).end();
}

export async function me(req: Request, res: Response) {
  const user = await UserModel.findOne({ _id: req.auth!.userId, tenantId: req.tenant!.id });
  if (!user) throw AppError.notFound('User not found');
  res.json({ success: true, data: { user, roles: req.auth!.roles, permissions: req.auth!.permissions } });
}

export async function sendEmailOtp(req: Request, res: Response) {
  res.json({ success: true, data: await otpService.sendOtp(req.tenant!.id, { channel: 'email', destination: req.body.email }, req.ip) });
}

export async function verifyEmailOtp(req: Request, res: Response) {
  const { email, code, name } = req.body;
  req.audit = { label: maskContact(email) };
  sendSignIn(req, res, await otpService.verifyOtp(req.tenant!.id, { channel: 'email', destination: email }, code, name, meta(req)));
}

export async function sendPhoneOtp(req: Request, res: Response) {
  res.json({ success: true, data: await otpService.sendOtp(req.tenant!.id, { channel: 'sms', destination: req.body.mobile }, req.ip) });
}

export async function verifyPhoneOtp(req: Request, res: Response) {
  const { mobile, code, name } = req.body;
  req.audit = { label: maskContact(mobile) };
  sendSignIn(req, res, await otpService.verifyOtp(req.tenant!.id, { channel: 'sms', destination: mobile }, code, name, meta(req)));
}

export async function firebaseSignIn(req: Request, res: Response) {
  sendSignIn(req, res, await otpService.firebaseSignIn(req.tenant!.id, req.body.idToken, req.body.name, meta(req)));
}

/** Second sign-in step for accounts with admin access. After a first-time setup the response also has recovery codes. */
export async function verifyMfa(req: Request, res: Response) {
  const { challengeToken, code } = req.body;
  const result = await mfaService.verifyMfa(req.tenant!.id, challengeToken, code, meta(req), (label) => { req.audit = { label }; });
  sendSignIn(req, res, result);
}

export function otpConfig(_req: Request, res: Response) {
  res.json({ success: true, data: { phone: isSmsConfigured(), google: isFirebaseConfigured(), email: true, emailDelivery: mailDelivery() } });
}
