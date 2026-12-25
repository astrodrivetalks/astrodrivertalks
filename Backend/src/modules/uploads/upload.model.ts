import { Schema, model } from 'mongoose';

export const VISIBILITIES = ['public', 'private'] as const;

/** A file in Supabase Storage, at `path` in the bucket. */
const uploadSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true }, // who uploaded it
    purpose: { type: String, enum: ['file', 'photo'], required: true }, // photo: the picture of an account or astrologer (photo.service.ts)
    fileId: { type: String, required: true }, // random: the address of a public image can't be guessed
    name: { type: String, required: true }, // as uploaded, for display
    kind: { type: String, enum: ['image', 'pdf', 'document'], required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    visibility: { type: String, enum: VISIBILITIES, required: true },
    path: { type: String, required: true },
  },
  { timestamps: true, collection: 'uploads' },
);
uploadSchema.index({ tenantId: 1, userId: 1, purpose: 1, createdAt: -1 });
uploadSchema.index({ fileId: 1 }, { unique: true });

export const UploadModel = model('Upload', uploadSchema);
