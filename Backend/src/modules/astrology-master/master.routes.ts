import { Router } from 'express';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { HouseModel, NakshatraModel, PlanetModel, ZodiacSignModel } from './master.models.js';

const projection = { __v: 0, createdAt: 0, updatedAt: 0 };

// Public, read-only reference data. Cache-friendly.
export const masterRouter = Router();
masterRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'public, max-age=3600');
  next();
});
masterRouter.get('/zodiac-signs', asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await ZodiacSignModel.find({ isActive: true }, projection).sort({ order: 1 }).lean() });
}));
masterRouter.get('/planets', asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await PlanetModel.find({ isActive: true }, projection).sort({ order: 1 }).lean() });
}));
masterRouter.get('/nakshatras', asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await NakshatraModel.find({ isActive: true }, projection).sort({ number: 1 }).lean() });
}));
masterRouter.get('/houses', asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await HouseModel.find({}, projection).sort({ number: 1 }).lean() });
}));
