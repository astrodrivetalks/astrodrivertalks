import type { Types } from 'mongoose';
import { UserModel } from '../users/user.model.js';
import { AstrologerModel } from '../catalog/catalog.models.js';
import { ConsultationModel } from '../consultations/consultation.model.js';
import { RefundModel, TransactionModel } from '../commerce/commerce.models.js';
import { SupportTicketModel } from '../support/ticket.model.js';

const countBy = async (model: typeof ConsultationModel | typeof AstrologerModel, match: object, field: string) => {
  const rows = await (model as typeof ConsultationModel).aggregate<{ _id: string; n: number; sum?: number }>([
    { $match: match },
    { $group: { _id: `$${field}`, n: { $sum: 1 }, sum: { $sum: { $ifNull: ['$amountMinor', 0] } } } },
  ]);
  return Object.fromEntries(rows.map((r) => [r._id, { count: r.n, amountMinor: r.sum ?? 0 }]));
};

/** Each section belongs to a module and is left out when `canRead` says the role can't read that module. */
export async function dashboardStats(tenantId: Types.ObjectId, canRead: (module: string) => boolean) {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const since14 = new Date(now.getTime() - 13 * 86_400_000);
  since14.setHours(0, 0, 0, 0);

  const [
    customers, newCustomers, astrologersByStatus, kycPending, onlineAstrologers,
    consultationsByStatus, revenueByType, pendingRefunds, openTickets, recentTransactions, topAstrologers, daily,
  ] = await Promise.all([
    UserModel.countDocuments({ tenantId, userType: 'customer' }),
    UserModel.countDocuments({ tenantId, userType: 'customer', createdAt: { $gte: monthStart } }),
    countBy(AstrologerModel, { tenantId }, 'status'),
    AstrologerModel.countDocuments({ tenantId, kycStatus: 'submitted' }),
    AstrologerModel.countDocuments({ tenantId, status: 'approved', isOnline: true }),
    countBy(ConsultationModel, { tenantId, createdAt: { $gte: monthStart } }, 'status'),
    TransactionModel.aggregate<{ _id: string; sum: number; n: number }>([
      { $match: { tenantId, status: 'successful', createdAt: { $gte: monthStart } } },
      { $group: { _id: '$type', sum: { $sum: '$netMinor' }, n: { $sum: 1 } } },
    ]),
    RefundModel.aggregate<{ n: number; sum: number }>([
      { $match: { tenantId, status: { $in: ['requested', 'under_review', 'approved', 'processing'] } } },
      { $group: { _id: null, n: { $sum: 1 }, sum: { $sum: '$amountMinor' } } },
    ]),
    SupportTicketModel.countDocuments({ tenantId, status: { $in: ['open', 'in_progress'] } }),
    TransactionModel.find({ tenantId }).sort({ createdAt: -1 }).limit(8).populate('userId', 'name photoUrl').lean(),
    AstrologerModel.find({ tenantId, status: 'approved' }, { displayName: 1, slug: 1, photoUrl: 1, rating: 1, consultationCount: 1, isOnline: 1, specializations: 1 })
      .sort({ consultationCount: -1, rating: -1 }).limit(5).lean(),
    ConsultationModel.aggregate<{ _id: string; n: number; sum: number }>([
      { $match: { tenantId, createdAt: { $gte: since14 } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } }, n: { $sum: 1 }, sum: { $sum: '$amountMinor' } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const revenue = Object.fromEntries(revenueByType.map((r) => [r._id, { amountMinor: r.sum, count: r.n }]));
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(since14.getTime() + i * 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const row = daily.find((x) => x._id === d);
    return { date: d, consultations: row?.n ?? 0, amountMinor: row?.sum ?? 0 };
  });

  return {
    currency: 'INR',
    ...(canRead('USERS') && { customers: { total: customers, newThisMonth: newCustomers } }),
    ...(canRead('ASTROLOGERS') && { astrologers: { byStatus: astrologersByStatus, kycPending, online: onlineAstrologers }, topAstrologers }),
    ...(canRead('CONSULTATIONS') && { consultations: { byStatus: consultationsByStatus }, daily: days }),
    ...(canRead('TRANSACTIONS') && { revenue, recentTransactions }),
    ...(canRead('REFUNDS') && { refunds: { pendingCount: pendingRefunds[0]?.n ?? 0, pendingAmountMinor: pendingRefunds[0]?.sum ?? 0 } }),
    ...(canRead('TICKETS') && { support: { openTickets } }),
  };
}
