import express, { type ErrorRequestHandler, type Request, type RequestHandler } from 'express';
import { AppError } from '../../shared/errors/AppError.js';

/** Vercel refuses request bodies over 4.5 MB, so the limit stays below that. */
export const MAX_BYTES = 4 * 1024 * 1024;
export const tooLarge = () => new AppError(413, 'FILE_TOO_LARGE', `The file is larger than ${MAX_BYTES / 1024 / 1024} MB`);

const onError: ErrorRequestHandler = (err, _req, _res, next) => next((err as { type?: string }).type === 'entity.too.large' ? tooLarge() : err);
/** Reads a multipart/form-data body. Put it after the access checks, so a refused request isn't read. */
export const formBody: (RequestHandler | ErrorRequestHandler)[] = [express.raw({ type: 'multipart/form-data', limit: MAX_BYTES + 16 * 1024 }), onError]; // room for the form around the file

/** The one file in the field `file`, and the form's other fields. */
export async function readForm(req: Request) {
  if (!Buffer.isBuffer(req.body)) throw AppError.badRequest('Send the file as multipart/form-data');
  const form = await new Response(new Uint8Array(req.body), { headers: { 'content-type': req.header('content-type')! } }).formData()
    .catch(() => { throw AppError.badRequest('The form data could not be read'); });
  const files = form.getAll('file');
  const file = files[0];
  if (files.length !== 1 || !file || typeof file === 'string') throw AppError.badRequest('Send one file in the field "file"');
  return { file, form };
}
