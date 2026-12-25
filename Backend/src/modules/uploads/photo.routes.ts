import { Router, type Request, type RequestHandler } from 'express';
import { limiter } from '../../shared/middleware/rateLimit.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { requirePermission } from '../auth/auth.middleware.js';
import { formBody, readForm } from './multipart.js';
import { astrologerTarget, ownTarget, removePhoto, setPhoto, userTarget } from './photo.service.js';

const uploads = limiter(15, 40);

/** PUT (multipart/form-data, field `file`) sets a photo, DELETE removes it. */
function photo(router: Router, path: string, target: (req: Request) => ReturnType<typeof ownTarget>, ...access: RequestHandler[]) {
  router.put(path, ...access, uploads, ...formBody, asyncHandler(async (req, res) => {
    const { file } = await readForm(req);
    res.json({ success: true, data: await setPhoto(req, await target(req), file) });
  }));
  router.delete(path, ...access, asyncHandler(async (req, res) => {
    res.json({ success: true, data: await removePhoto(req, await target(req)) });
  }));
}

/** Mounted on /me: every signed-in account can change its own photo. */
export const ownPhotoRouter = Router();
photo(ownPhotoRouter, '/photo', ownTarget);

/** Mounted on /admin. */
export const adminPhotoRouter = Router();
photo(adminPhotoRouter, '/users/:id/photo', userTarget, requirePermission('USERS.WRITE'));
photo(adminPhotoRouter, '/astrologers/:id/photo', astrologerTarget, requirePermission('ASTROLOGERS.WRITE'));
