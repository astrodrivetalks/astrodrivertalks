import { Schema, model } from 'mongoose';

/** Text messages of a consultation, for chat sessions and for the side chat of calls. */
const messageSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    consultationId: { type: Schema.Types.ObjectId, ref: 'Consultation', required: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    senderRole: { type: String, enum: ['customer', 'astrologer'], required: true },
    body: { type: String, required: true, maxlength: 2000 },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'consultation_messages' },
);
messageSchema.index({ consultationId: 1, createdAt: 1 });

export const ConsultationMessageModel = model('ConsultationMessage', messageSchema);
