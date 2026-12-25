import { randomUUID } from 'node:crypto';
import type { Types } from 'mongoose';
import { AppError } from '../../shared/errors/AppError.js';
import { putObject, removeObject, signedUrl } from '../../shared/storage/supabase.js';
import type { AuthContext } from '../../types.js';
import { allows } from '../auth/auth.middleware.js';
import { detectType } from './file-type.js';
import { MAX_BYTES, tooLarge } from './multipart.js';
import { UploadModel, type VISIBILITIES } from './upload.model.js';

const LINK_SECONDS = 10 * 60;
/** Anyone on the internet can open a public file, so only people who manage pages with pictures can add one. */
const PUBLIC_UPLOADERS = ['APP_ASTRO_PROFILE.WRITE', 'ASTROLOGERS.WRITE', 'BANNERS.WRITE', 'PAGES.WRITE'];

/** The bucket's folders. Each account has its own folder inside, by id. */
export const folderFor = (userType: string) => (userType === 'astrologer' ? 'Astrologers' : userType === 'customer' ? 'Customers' : 'Organization');

type Ctx = { tenantId: Types.ObjectId; auth: AuthContext };
type Visibility = (typeof VISIBILITIES)[number];
type Stored = { _id: Types.ObjectId; fileId: string; name: string; kind: string; mimeType: string; size: number; visibility: Visibility; path: string; createdAt: Date };

/** The address of a public image, relative to the API. It redirects to the file, so the bucket can stay private. */
export const imagePath = (fileId: string) => `/public/images/${fileId}`;

const view = ({ _id, name, kind, mimeType, size, visibility, createdAt }: Stored) => ({ _id, name, kind, mimeType, size, visibility, createdAt });
async function withUrl(f: Stored) {
  if (f.visibility === 'public') return { ...view(f), url: imagePath(f.fileId) };
  return { ...view(f), url: await signedUrl(f.path, LINK_SECONDS), urlExpiresAt: new Date(Date.now() + LINK_SECONDS * 1000) };
}

/** Checks a file by its content, saves it in `folder` and records it. */
export async function store({ tenantId, auth }: Ctx, file: File, to: { folder: string; purpose: 'file' | 'photo'; visibility: Visibility }) {
  const data = Buffer.from(await file.arrayBuffer());
  if (!data.length) throw AppError.badRequest('The file is empty');
  if (data.length > MAX_BYTES) throw tooLarge();
  // Only the last part of the name, without control characters.
  const name = file.name.split(/[\\/]/).pop()!.replace(/\p{C}/gu, '').trim().slice(-150) || 'file';
  const type = detectType(data, name);
  if (to.purpose === 'photo' && type?.kind !== 'image') throw new AppError(415, 'UNSUPPORTED_FILE', 'Choose a JPG, PNG or WebP image');
  if (!type) throw new AppError(415, 'UNSUPPORTED_FILE', 'Upload a JPG, PNG or WebP image, a PDF, or a Word document (DOC, DOCX)');
  if (to.visibility === 'public' && type.kind !== 'image') throw AppError.badRequest('Only images can be public. Upload documents as private.');
  const fileId = randomUUID();
  const path = `${to.folder}/${to.purpose === 'photo' ? 'photo' : 'files'}/${fileId}.${type.ext}`; // nothing from the client goes into the path
  await putObject(path, data, type.mimeType);
  try {
    const doc = await UploadModel.create({ tenantId, userId: auth.userId, purpose: to.purpose, fileId, name, kind: type.kind, mimeType: type.mimeType, size: data.length, visibility: to.visibility, path });
    return doc.toObject() as unknown as Stored;
  } catch (err) {
    await removeObject(path).catch(() => undefined); // don't leave a file nobody can find
    throw err;
  }
}

/** Deletes the file, then its record, so a failure can be tried again. */
export async function discard(f: { _id: Types.ObjectId; path: string }) {
  await removeObject(f.path);
  await UploadModel.deleteOne({ _id: f._id });
}

// ───────── /uploads: images and documents people add themselves ─────────

export async function create(ctx: Ctx, file: File, visibility: Visibility) {
  if (visibility === 'public' && !allows(ctx.auth, ...PUBLIC_UPLOADERS)) throw AppError.forbidden('Your role can’t upload public images');
  const saved = await store(ctx, file, { folder: `${folderFor(ctx.auth.userType)}/${ctx.auth.userId}`, purpose: 'file', visibility });
  return withUrl(saved);
}

/** Own files only; a Super Admin can open and delete any file of the tenant. */
async function find({ tenantId, auth }: Ctx, id: string) {
  const f = await UploadModel.findOne({ _id: id, tenantId, purpose: 'file', ...(auth.userType === 'super_admin' ? {} : { userId: auth.userId }) }).lean();
  if (!f) throw AppError.notFound('File not found');
  return f as Stored;
}

export const get = async (ctx: Ctx, id: string) => withUrl(await find(ctx, id));

/** The account's own files, newest first, without links: open one with GET /uploads/:id. */
export async function list({ tenantId, auth }: Ctx, page: number, limit: number) {
  const filter = { tenantId, userId: auth.userId, purpose: 'file' as const };
  const [items, total] = await Promise.all([
    UploadModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    UploadModel.countDocuments(filter),
  ]);
  return { items: (items as Stored[]).map(view), total, page, limit };
}

export async function remove(ctx: Ctx, id: string) {
  const f = await find(ctx, id);
  await discard(f);
  return f;
}

// ───────── Public images ─────────

const SIGN_SECONDS = 60 * 60;
/** How long browsers may reuse the redirect. With KEEP_MS it stays below SIGN_SECONDS, so a reused link still works. */
export const REDIRECT_SECONDS = 30 * 60;
const KEEP_MS = 25 * 60_000;
const links = new Map<string, { url: string; until: number }>();

export async function publicImage(fileId: string) {
  const hit = links.get(fileId);
  if (hit && hit.until > Date.now()) return hit.url;
  const f = await UploadModel.findOne({ fileId, visibility: 'public' }, { path: 1 }).lean();
  if (!f) throw AppError.notFound('Image not found');
  const url = await signedUrl(f.path, SIGN_SECONDS);
  if (links.size > 5_000) links.clear();
  links.set(fileId, { url, until: Date.now() + KEEP_MS });
  return url;
}
