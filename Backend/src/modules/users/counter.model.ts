import { Schema, model, type Types } from 'mongoose';

const counterSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    key: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { collection: 'counters' },
);
counterSchema.index({ tenantId: 1, key: 1 }, { unique: true });

export const CounterModel = model('Counter', counterSchema);

/** Atomically allocates the next human-readable code, e.g. USR000001. */
export async function nextCode(tenantId: Types.ObjectId, key: string, prefix: string, width = 6) {
  const counter = await CounterModel.findOneAndUpdate(
    { tenantId, key },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' },
  );
  return `${prefix}${String(counter.seq).padStart(width, '0')}`;
}
