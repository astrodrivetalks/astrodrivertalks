import { Schema, model } from 'mongoose';

/** Text messages of a consultation, for chat sessions and for the side chat of calls. */
const messageSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    consultationId: { type: Schema.Types.ObjectId, ref: 'Consultation', required: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: function (this: { ai?: boolean | null }) { return !this.ai; } },
    senderRole: { type: String, enum: ['customer', 'astrologer'], required: true },
    body: { type: String, required: true, maxlength: 2000 },
    ai: Boolean, // written by AstroBot, which has no account
    replyTo: Schema.Types.ObjectId, // AstroBot: the customer message this answers, or the consultation for its opening
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'consultation_messages' },
);
messageSchema.index({ consultationId: 1, createdAt: 1 });

export const ConsultationMessageModel = model('ConsultationMessage', messageSchema);
