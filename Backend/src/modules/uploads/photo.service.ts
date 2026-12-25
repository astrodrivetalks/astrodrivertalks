import type { Request } from 'express';
import type { Types } from 'mongoose';
import { logger } from '../../config/logger.js';
import { AppError } from '../../shared/errors/AppError.js';
import { objectId } from '../../shared/utils/zod.js';
import { allows } from '../auth/auth.middleware.js';
import { AstrologerModel } from '../catalog/catalog.models.js';
import { withTransaction } from '../commerce/wallet.service.js';
import { beforeUpdateUser } from '../users/user.admin.js';
import { UserModel } from '../users/user.model.js';
import { UploadModel } from './upload.model.js';
import { discard, folderFor, imagePath, store } from './upload.service.js';

/**
 * Profile photos. An astrologer has one photo for the account and the public profile, like their email and mobile.
 * `photoUrl` holds the address relative to the API, so it works on every environment that shares the database.
 */
interface Target { label: string; folder: string; userId?: Types.ObjectId; profileIds: Types.ObjectId[]; current: (string | null | undefined)[] }

async function accountTarget(req: Request, id: string): Promise<Target> {
  const tenantId = req.tenant!.id;
  const user = await UserModel.findOne({ _id: id, tenantId }, { name: 1, userType: 1, photoUrl: 1 }).lean();
  if (!user) throw AppError.notFound('User not found');
  const profiles = await AstrologerModel.find({ tenantId, userId: id }, { photoUrl: 1 }).lean();
  return { label: user.name, folder: `${folderFor(user.userType)}/${user._id}`, userId: user._id, profileIds: profiles.map((p) => p._id), current: [user.photoUrl, ...profiles.map((p) => p.photoUrl)] };
}

export async function ownTarget(req: Request) {
  const t = await accountTarget(req, req.auth!.userId);
  if (t.profileIds.length && !allows(req.auth!, 'APP_ASTRO_PROFILE.WRITE')) throw AppError.forbidden();
  return t;
}

export async function userTarget(req: Request) {
  const t = await accountTarget(req, objectId.parse(req.params.id));
  await beforeUpdateUser({}, req); // the same limits as editing: not someone with more access
  if (t.profileIds.length && !allows(req.auth!, 'ASTROLOGERS.WRITE')) throw AppError.forbidden('Changing an astrologer’s photo also needs Write on Astrologers');
  return t;
}

export async function astrologerTarget(req: Request): Promise<Target> {
  const tenantId = req.tenant!.id;
  const p = await AstrologerModel.findOne({ _id: objectId.parse(req.params.id), tenantId }, { displayName: 1, photoUrl: 1, userId: 1 }).lean();
  if (!p) throw AppError.notFound('Astrologer not found');
  if (p.userId && await UserModel.exists({ _id: p.userId, tenantId })) return accountTarget(req, String(p.userId));
  return { label: p.displayName, folder: `Astrologers/${p._id}`, profileIds: [p._id], current: [p.photoUrl] };
}

/** Saves the new photo (or none) on the account and profile, then deletes the files it replaces. */
async function save(req: Request, t: Target, photoUrl: string | null) {
  const tenantId = req.tenant!.id;
  const change = photoUrl ? { $set: { photoUrl } } : { $unset: { photoUrl: 1 } };
  // updatedAt stays: an open form reloads when it changes, which would drop what someone is typing.
  await withTransaction(async (session) => {
    if (t.userId) await UserModel.updateOne({ _id: t.userId, tenantId }, change, { session, timestamps: false });
    if (t.profileIds.length) await AstrologerModel.updateMany({ _id: { $in: t.profileIds }, tenantId }, change, { session, timestamps: false });
  });
  const old = t.current.flatMap((u) => /^\/public\/images\/([\w-]{36})$/.exec(u ?? '')?.[1] ?? []);
  const files = await UploadModel.find({ tenantId, purpose: 'photo', fileId: { $in: old } }, { path: 1 }).lean();
  await Promise.all(files.map((f) => discard(f).catch((err) => logger.warn({ err, upload: f._id }, 'Old photo not deleted'))));
  req.audit = { resourceId: String(t.userId ?? t.profileIds[0]), label: t.label, changes: [{ field: 'photo', to: photoUrl ? 'changed' : 'removed' }] };
  return { photoUrl };
}

export async function setPhoto(req: Request, t: Target, file: File) {
  const saved = await store({ tenantId: req.tenant!.id, auth: req.auth! }, file, { folder: t.folder, purpose: 'photo', visibility: 'public' });
  try {
    return await save(req, t, imagePath(saved.fileId));
  } catch (err) {
    await discard(saved).catch(() => undefined);
    throw err;
  }
}
export const removePhoto = (req: Request, t: Target) => save(req, t, null);
