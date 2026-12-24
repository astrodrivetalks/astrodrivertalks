import type { Request } from 'express';
import type { Types } from 'mongoose';
import { z } from 'zod';
import { AuditLogModel } from './audit.model.js';
import { AUDIT_MODULES, CRUD, SOURCES, type AuditModule, type Crud, type Source } from './audit.catalog.js';

export const AUDIT_PERIODS = ['today', '7d', '30d', '90d', 'all'] as const;
const DAY = 86_400_000;

function since(period: (typeof AUDIT_PERIODS)[number]): Date | undefined {
  if (period === 'all') return undefined;
  if (period !== 'today') return new Date(Date.now() - parseInt(period, 10) * DAY);
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  return new Date(`${today}T00:00:00+05:30`);
}

/** Turns `?period=7d` into a createdAt filter, shared by the summary and the entry list. */
export function periodFilter(req: Request): Record<string, unknown> {
  const from = since(z.enum(AUDIT_PERIODS).default('all').parse(req.query.period || undefined));
  return from ? { createdAt: { $gte: from } } : {};
}

type Counts = Record<Crud, number>;
type PageSummary = Omit<AuditModule, 'group'> & Record<Source, Counts> & { failed: number };
const zero = (): Counts => ({ create: 0, update: 0, delete: 0 });

/** Every page, grouped by category, with its create / update / delete counts for the portal and mobile app. */
export async function auditSummary(tenantId: Types.ObjectId, filter: Record<string, unknown>) {
  const rows = await AuditLogModel.aggregate<{ _id: { module: string; source: Source; crud: Crud; outcome: string }; n: number }>([
    { $match: { ...filter, tenantId, module: { $exists: true } } },
    { $group: { _id: { module: '$module', source: '$source', crud: '$crud', outcome: '$outcome' }, n: { $sum: 1 } } },
  ]);
  const pages = new Map(AUDIT_MODULES.map(({ group, ...m }) => [m.key, { group, page: { ...m, portal: zero(), mobile: zero(), failed: 0 } as PageSummary }]));
  const totals = { portal: zero(), mobile: zero(), failed: 0 };
  for (const { _id: k, n } of rows) {
    const page = pages.get(k.module)?.page;
    if (!page || !SOURCES.includes(k.source) || !CRUD.includes(k.crud)) continue;
    if (k.outcome === 'failed') { page.failed += n; totals.failed += n; continue; }
    page[k.source][k.crud] += n;
    totals[k.source][k.crud] += n;
  }
  const groups: { name: string; pages: PageSummary[] }[] = [];
  for (const { group, page } of pages.values()) {
    let g = groups.find((x) => x.name === group);
    if (!g) groups.push((g = { name: group, pages: [] }));
    g.pages.push(page);
  }
  return { groups, totals };
}
