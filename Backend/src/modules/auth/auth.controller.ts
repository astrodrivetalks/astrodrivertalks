import type { Request, Response } from 'express';
import * as authService from './auth.service.js';
import { UserModel } from '../users/user.model.js';
import { AppError } from '../../shared/errors/AppError.js';

const meta = (req: Request) => ({
  ip: req.ip,
  userAgent: req.header('user-agent'),
  platform: (req.body?.platform ?? 'web') as 'web',
});

export async function register(req: Request, res: Response) {
  const result = await authService.register(req.tenant!.id, req.body, meta(req));
  res.status(201).json({ success: true, data: result });
}

export async function login(req: Request, res: Response) {
  const result = await authService.login(req.tenant!.id, req.body, meta(req));
  res.json({ success: true, data: result });
}

export async function refresh(req: Request, res: Response) {
  const tokens = await authService.refresh(req.tenant!.id, req.body.refreshToken, meta(req));
  res.json({ success: true, data: { tokens } });
}

export async function logout(req: Request, res: Response) {
  await authService.logout(req.tenant!.id, req.auth!.sessionId);
  res.status(204).end();
}

export async function me(req: Request, res: Response) {
  const user = await UserModel.findOne({ _id: req.auth!.userId, tenantId: req.tenant!.id });
  if (!user) throw AppError.notFound('User not found');
  res.json({ success: true, data: { user, roles: req.auth!.roles, permissions: req.auth!.permissions } });
}
