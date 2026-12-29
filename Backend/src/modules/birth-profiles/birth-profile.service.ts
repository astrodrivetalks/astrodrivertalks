import mongoose, { type Types } from 'mongoose';
import { BirthProfileModel } from './birth-profile.model.js';
import { AppError } from '../../shared/errors/AppError.js';
import { toSkip, type Pagination } from '../../shared/utils/pagination.js';
import type { CreateBirthProfileInput, UpdateBirthProfileInput } from './birth-profile.validation.js';

type Owner = { tenantId: Types.ObjectId; userId: string };
const MAX_PROFILES_PER_USER = 25;
const ownerFilter = ({ tenantId, userId }: Owner) => ({ tenantId, userId, deletedAt: null });

export async function list(owner: Owner, page: Pagination) {
  const filter = ownerFilter(owner);
  const [items, total] = await Promise.all([
    BirthProfileModel.find(filter).sort({ isDefault: -1, createdAt: -1 }).skip(toSkip(page)).limit(page.limit).lean(),
    BirthProfileModel.countDocuments(filter),
  ]);
  return { items, page: page.page, limit: page.limit, total };
}

export async function get(owner: Owner, id: string) {
  const profile = await BirthProfileModel.findOne({ _id: id, ...ownerFilter(owner) }).lean();
  if (!profile) throw AppError.notFound('Birth profile not found');
  return profile;
}

/** Creating/updating a default profile atomically clears the previous default. */
export async function create(owner: Owner, input: CreateBirthProfileInput) {
  const count = await BirthProfileModel.countDocuments(ownerFilter(owner));
  if (count >= MAX_PROFILES_PER_USER) throw AppError.badRequest(`A maximum of ${MAX_PROFILES_PER_USER} profiles is allowed`);
  const isDefault = input.isDefault || count === 0;

  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      if (isDefault) {
        await BirthProfileModel.updateMany({ ...ownerFilter(owner), isDefault: true }, { $set: { isDefault: false } }, { session });
      }
      const [doc] = await BirthProfileModel.create([{ ...input, ...owner, isDefault }], { session });
      return doc.toObject();
    });
  } finally {
    await session.endSession();
  }
}

export async function update(owner: Owner, id: string, input: UpdateBirthProfileInput) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      if (input.isDefault) {
        await BirthProfileModel.updateMany(
          { ...ownerFilter(owner), isDefault: true, _id: { $ne: id } },
          { $set: { isDefault: false } },
          { session },
        );
      }
      const updated = await BirthProfileModel.findOneAndUpdate(
        { _id: id, ...ownerFilter(owner) },
        { $set: toSet(input) },
        { returnDocument: 'after', runValidators: true, session },
      ).lean();
      if (!updated) throw AppError.notFound('Birth profile not found');
      return updated;
    });
  } finally {
    await session.endSession();
  }
}

export async function remove(owner: Owner, id: string) {
  const res = await BirthProfileModel.updateOne(
    { _id: id, ...ownerFilter(owner) },
    { $set: { deletedAt: new Date(), isDefault: false } },
  );
  if (res.matchedCount === 0) throw AppError.notFound('Birth profile not found');
}

/**
 * The birth details and the place are sent whole and replace the old ones, so an old time or old coordinates don't stay
 * behind. Preferences are merged.
 */
function toSet({ preferences, ...rest }: UpdateBirthProfileInput) {
  const set: Record<string, unknown> = { ...rest };
  for (const [k, v] of Object.entries(preferences ?? {})) set[`preferences.${k}`] = v;
  return Object.fromEntries(Object.entries(set).filter(([, v]) => v !== undefined));
}
