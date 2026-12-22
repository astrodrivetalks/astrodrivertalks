import { Schema, model } from 'mongoose';

const messageSchema = new Schema(
  { authorId: { type: Schema.Types.ObjectId, ref: 'User' }, authorType: { type: String, enum: ['customer', 'agent', 'system'] }, body: { type: String, required: true } },
  { timestamps: { createdAt: true, updatedAt: false }, _id: true },
);

const ticketSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    code: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    customerName: String,
    subject: { type: String, required: true },
    category: { type: String, enum: ['payment', 'refund', 'consultation', 'account', 'privacy', 'technical', 'other'], default: 'other' },
    priority: { type: String, enum: ['low', 'normal', 'high', 'urgent'], default: 'normal' },
    status: { type: String, enum: ['open', 'pending_customer', 'in_progress', 'resolved', 'closed'], default: 'open' },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    consultationId: { type: Schema.Types.ObjectId, ref: 'Consultation' },
    // Bounded thread (max 200 messages enforced in service); long threads move to their own collection later.
    messages: { type: [messageSchema], default: [] },
  },
  { timestamps: true, collection: 'support_tickets' },
);
ticketSchema.index({ tenantId: 1, code: 1 }, { unique: true });
ticketSchema.index({ tenantId: 1, status: 1, priority: 1, createdAt: -1 });
ticketSchema.index({ tenantId: 1, userId: 1, createdAt: -1 });

export const SupportTicketModel = model('SupportTicket', ticketSchema);
