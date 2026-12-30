/**
 * Permission catalog: every menu module a role can be granted, grouped like the menus.
 *
 * A permission code is `<MODULE>.<ACTION>`, e.g. `ASTROLOGERS.WRITE`.
 *   SHOW   – the module appears in the menu
 *   READ   – list and open records          (GET)
 *   WRITE  – create and edit records         (POST / PATCH)
 *   DELETE – delete records                  (DELETE)
 * READ, WRITE and DELETE need SHOW; WRITE and DELETE also need READ (you can't edit what you can't open).
 *
 * User Management also has one row per account type (its tabs, e.g. `USERS_CUSTOMER.SHOW`). They only have SHOW: it decides
 * whether that type can be seen at all, and what can be done with it follows READ, WRITE and DELETE of USERS.
 *
 * The catalog is synced to the `permission_modules` collection on startup, and the role editor reads it from there.
 */

export const ACTIONS = ["SHOW", "READ", "WRITE", "DELETE"] as const;
export type Action = (typeof ACTIONS)[number];

/** admin = the admin panel menus; app = the customer / astrologer website and mobile app. */
export const ROLE_APPS = ["admin", "app"] as const;
export type RoleApp = (typeof ROLE_APPS)[number];

export interface ModuleDef {
  key: string;
  app: RoleApp;
  group: string;
  groupOrder: number;
  order: number;
  label: string;
  icon: string;
  description: string;
  actions: Action[];
  /** Set on a tab: the key of the module it belongs to. */
  parent?: string;
}

const ALL: Action[] = ["SHOW", "READ", "WRITE", "DELETE"];
const NO_DELETE: Action[] = ["SHOW", "READ", "WRITE"];
const READ_ONLY: Action[] = ["SHOW", "READ"];

/** URL segment of an admin resource → module key, e.g. promo-codes → PROMO_CODES. */
export const moduleKey = (resourceName: string) =>
  resourceName.toUpperCase().replace(/-/g, "_");

type Row = [
  key: string,
  label: string,
  icon: string,
  actions: Action[],
  description: string,
];
const GROUPS: { app: RoleApp; group: string; rows: Row[] }[] = [
  {
    app: "admin",
    group: "Overview",
    rows: [
      [
        "DASHBOARD",
        "Dashboard",
        "LayoutDashboard",
        READ_ONLY,
        "Key numbers and items that need attention",
      ],
    ],
  },
  {
    app: "admin",
    group: "Operations",
    rows: [
      [
        "CONSULTATIONS",
        "Consultations",
        "MessagesSquare",
        ALL,
        "Chat, audio and video sessions",
      ],
      [
        "ASTROLOGERS",
        "Astrologers",
        "Sparkles",
        ALL,
        "Profiles, KYC, rates and availability",
      ],
      ["REVIEWS", "Reviews", "Star", ALL, "Customer ratings and moderation"],
      [
        "TICKETS",
        "Support tickets",
        "LifeBuoy",
        ALL,
        "Customer support conversations",
      ],
    ],
  },
  {
    app: "admin",
    group: "Finance",
    rows: [
      [
        "TRANSACTIONS",
        "Transactions",
        "ArrowLeftRight",
        ALL,
        "Payments and their status",
      ],
      ["WALLETS", "Wallets", "Wallet", READ_ONLY, "Customer wallet balances"],
      [
        "WALLET_LEDGER",
        "Wallet ledger",
        "BookOpenText",
        READ_ONLY,
        "Every credit and debit",
      ],
      ["REFUNDS", "Refunds", "Undo2", ALL, "Refund requests and approvals"],
      [
        "PAYOUTS",
        "Astrologer payouts",
        "Banknote",
        ALL,
        "Settlements to astrologers",
      ],
      [
        "PAYMENT_PROVIDERS",
        "Payment providers",
        "CreditCard",
        ALL,
        "Gateways and routing",
      ],
      ["TAX_RULES", "Tax rules", "Receipt", ALL, "GST / VAT rates by country"],
    ],
  },
  {
    app: "admin",
    group: "Growth",
    rows: [
      ["PROMO_CODES", "Promo codes", "TicketPercent", ALL, "Discount codes"],
      ["CAMPAIGNS", "Campaigns", "Megaphone", ALL, "Marketing campaigns"],
      [
        "CANCELLATION_POLICIES",
        "Cancellation policies",
        "CalendarX",
        ALL,
        "Fees and refund rules",
      ],
      ["LOYALTY_TIERS", "Loyalty tiers", "Crown", ALL, "Points and benefits"],
      [
        "SERVICES",
        "Services & pricing",
        "ShoppingBag",
        ALL,
        "Reports, kundli and other services",
      ],
    ],
  },
  {
    app: "admin",
    group: "Content",
    rows: [
      [
        "HOROSCOPES",
        "Horoscopes",
        "Sun",
        ALL,
        "Daily, weekly and monthly horoscopes",
      ],
      ["BANNERS", "Banners", "Image", ALL, "Home page and app banners"],
      ["PAGES", "CMS pages", "FileText", ALL, "About, terms, privacy …"],
      ["FAQS", "FAQs", "CircleHelp", ALL, "Questions and answers"],
      [
        "NOTIFICATION_TEMPLATES",
        "Notification templates",
        "BellRing",
        ALL,
        "Email, SMS, WhatsApp and push",
      ],
    ],
  },
  {
    app: "admin",
    group: "Access",
    rows: [
      [
        "USERS",
        "User Management",
        "UserCog",
        ALL,
        "Customer, staff and admin accounts",
      ],
      [
        "ROLES",
        "Roles & permissions",
        "ShieldCheck",
        ALL,
        "Who can see and change what",
      ],
      [
        "AUDIT_LOGS",
        "Audit logs",
        "History",
        READ_ONLY,
        "Who changed what, and when",
      ],
    ],
  },
  {
    app: "app",
    group: "My account",
    rows: [
      [
        "APP_WALLET",
        "Wallet",
        "Wallet",
        NO_DELETE,
        "Balance, history and recharge",
      ],
      [
        "APP_CONSULTATIONS",
        "Consultations",
        "CalendarClock",
        NO_DELETE,
        "Book, cancel and review sessions",
      ],
      [
        "APP_BIRTH_PROFILES",
        "Birth profiles",
        "Orbit",
        ALL,
        "Saved birth details for charts",
      ],
      [
        "APP_SUPPORT",
        "Support",
        "LifeBuoy",
        NO_DELETE,
        "Help tickets and replies",
      ],
    ],
  },
  {
    app: "app",
    group: "Astrologer",
    rows: [
      [
        "APP_ASTRO_PROFILE",
        "My profile",
        "Sparkles",
        NO_DELETE,
        "Astrologer accounts only: online status and public profile",
      ],
      [
        "APP_ASTRO_EARNINGS",
        "Earnings",
        "Banknote",
        READ_ONLY,
        "Astrologer accounts only: income by month and payouts",
      ],
      [
        "APP_ASTRO_REVIEWS",
        "My reviews",
        "Star",
        READ_ONLY,
        "Astrologer accounts only: ratings from customers",
      ],
    ],
  },
];

/** Tabs inside a module, in the order they are shown. */
const TABS: Record<string, Row[]> = {
  USERS: [
    [
      "USERS_TENANT_STAFF",
      "Tenant staff",
      "UserCog",
      ["SHOW"],
      "Staff accounts",
    ],
    [
      "USERS_TENANT_ADMIN",
      "Tenant admin",
      "ShieldCheck",
      ["SHOW"],
      "Admin accounts of this business",
    ],
    [
      "USERS_SUPER_ADMIN",
      "Super admin",
      "Crown",
      ["SHOW"],
      "Platform admin accounts",
    ],
    [
      "USERS_ASTROLOGER",
      "Astrologer",
      "Sparkles",
      ["SHOW"],
      "Astrologer accounts",
    ],
    [
      "USERS_CUSTOMER",
      "Customer",
      "Users",
      ["SHOW"],
      "Customer accounts, also the Customers menu",
    ],
  ],
};
const tabKeys = (parent: string) => TABS[parent]!.map(([key]) => key);

export const MODULES: ModuleDef[] = GROUPS.flatMap((g, gi) =>
  g.rows.flatMap((row, i) => {
    const def = (
      [key, label, icon, actions, description]: Row,
      order: number,
    ) => ({
      key,
      app: g.app,
      group: g.group,
      groupOrder: gi + 1,
      order,
      label,
      icon,
      description,
      actions,
    });
    return [
      def(row, i + 1),
      ...(TABS[row[0]] ?? []).map((tab, j) => ({
        ...def(tab, i + 1 + (j + 1) / 100),
        parent: row[0],
      })),
    ];
  }),
);
const BY_KEY = new Map(MODULES.map((m) => [m.key, m]));

/** Every valid permission code, e.g. for the Super Admin role. */
export const ALL_CODES = MODULES.flatMap((m) =>
  m.actions.map((a) => `${m.key}.${a}`),
);

export const codes = (keys: string[], actions: Action[] = ALL) =>
  keys.flatMap((k) =>
    (BY_KEY.get(k)?.actions ?? [])
      .filter((a) => actions.includes(a))
      .map((a) => `${k}.${a}`),
  );
export const keysOf = (app: RoleApp) =>
  MODULES.filter((m) => m.app === app).map((m) => m.key);
/** Modules that only make sense for astrologers. Of the built-in roles, only Astrologer gets them. */
export const ASTROLOGER_KEYS = MODULES.filter(
  (m) => m.app === "app" && m.group === "Astrologer",
).map((m) => m.key);
/** Website and app modules a built-in role has by default. */
export const appKeysFor = (roleCode: string) =>
  keysOf("app").filter(
    (k) => roleCode === "ASTROLOGER" || !ASTROLOGER_KEYS.includes(k),
  );

/**
 * A module that is on without any of its tabs has all of them: that is how roles saved before tabs existed are stored.
 * (Turning off the last tab in the role editor turns the module off.)
 */
export function withTabs(list: string[]): string[] {
  const added = Object.keys(TABS).flatMap((p) => {
    const tabs = tabKeys(p).map((k) => `${k}.SHOW`);
    return list.includes(`${p}.SHOW`) && !tabs.some((t) => list.includes(t))
      ? tabs
      : [];
  });
  return added.length ? [...list, ...added] : list;
}

/**
 * Keeps only codes that exist for the role's app and applies the dependency rules
 * (no READ/WRITE/DELETE without SHOW; WRITE/DELETE turn READ on; no tab without its module).
 */
export function normalizePermissions(input: string[], app: RoleApp): string[] {
  const granted = new Map<string, Set<Action>>();
  for (const raw of input) {
    const [key, action] = raw.trim().toUpperCase().split(".") as [
      string,
      Action,
    ];
    const m = BY_KEY.get(key);
    if (!m || m.app !== app || !m.actions.includes(action)) continue;
    if (!granted.has(key)) granted.set(key, new Set());
    granted.get(key)!.add(action);
  }
  const out: string[] = [];
  for (const [key, set] of granted) {
    if (!set.has("SHOW")) continue;
    const { parent } = BY_KEY.get(key)!;
    if (parent && !granted.get(parent)?.has("SHOW")) continue;
    if (
      (set.has("WRITE") || set.has("DELETE")) &&
      BY_KEY.get(key)!.actions.includes("READ")
    )
      set.add("READ");
    for (const a of ACTIONS) if (set.has(a)) out.push(`${key}.${a}`);
  }
  return withTabs(out).sort();
}

/**
 * Admin-panel permissions in `wanted` that `held` doesn't include. Customer-app permissions are left out:
 * they only reach the account's own wallet, bookings and tickets, so granting them never raises access.
 */
export const missingPermissions = (held: string[], wanted: string[]) =>
  wanted.filter((c) => !c.startsWith("APP_") && !held.includes(c));

// ───────── Legacy codes (MODULE.VIEW / CREATE / EDIT / DELETE, one code shared by several menus) ─────────

const LEGACY_MODULES: Record<string, string[]> = {
  USER: ["USERS"],
  ROLE: ["ROLES"],
  AUDIT: ["AUDIT_LOGS"],
  ASTROLOGER: ["ASTROLOGERS"],
  CATALOG: ["SERVICES"],
  CONSULTATION: ["CONSULTATIONS", "REVIEWS"],
  PAYMENT: ["TRANSACTIONS", "WALLETS", "WALLET_LEDGER", "PAYMENT_PROVIDERS"],
  REFUND: ["REFUNDS"],
  PAYOUT: ["PAYOUTS"],
  TAX: ["TAX_RULES"],
  PROMOTION: ["PROMO_CODES", "CAMPAIGNS", "LOYALTY_TIERS"],
  POLICY: ["CANCELLATION_POLICIES"],
  CONTENT: ["HOROSCOPES", "BANNERS", "PAGES", "FAQS", "NOTIFICATION_TEMPLATES"],
  SUPPORT: ["TICKETS"],
  BIRTH_PROFILE: ["APP_BIRTH_PROFILES"],
};
const LEGACY_ACTIONS: Record<string, Action[]> = {
  VIEW: ["SHOW", "READ"],
  CREATE: ["SHOW", "READ", "WRITE"],
  EDIT: ["SHOW", "READ", "WRITE"],
  DELETE: ["SHOW", "READ", "DELETE"],
};
const LEGACY_APP_ROLES = ["CUSTOMER", "ASTROLOGER"];

// ───────── Admin accounts and roles are only for admins ─────────

/** Staff (and any other account given an admin-panel role) never see admin accounts or admin roles, whatever their role says. */
export const seesAdmins = (userType: string) =>
  ["super_admin", "tenant_admin"].includes(userType);
/** The built-in role that stands for each account type. Every account has the one of its type. */
export const MAIN_ROLES: Record<string, string> = {
  super_admin: "SUPER_ADMIN",
  tenant_admin: "TENANT_ADMIN",
  tenant_staff: "TENANT_STAFF",
  astrologer: "ASTROLOGER",
  customer: "CUSTOMER",
};
export const ADMIN_ROLE_CODES = ["SUPER_ADMIN", "TENANT_ADMIN"];
export const ADMIN_TABS = ["USERS_SUPER_ADMIN", "USERS_TENANT_ADMIN"];
const isAdminTab = (code: string) => ADMIN_TABS.includes(code.split(".")[0]!);

/** The part of `list` that works for this account type. User Management itself goes when no tab is left. */
export function limitToAccount(list: string[], userType: string): string[] {
  if (seesAdmins(userType)) return list;
  const kept = list.filter((c) => !isAdminTab(c));
  return kept.some((c) => c.startsWith("USERS_"))
    ? kept
    : kept.filter((c) => !c.startsWith("USERS."));
}

/** Admin tabs a role already has. Someone who can't see them keeps them unchanged when saving the role. */
export const adminTabsOf = (list: string[]) =>
  withTabs(list).filter(isAdminTab);

/** What a stored role gives access to. */
export const rolePermissions = (role: Parameters<typeof upgradeLegacy>[0]) =>
  withTabs(upgradeLegacy(role));

export const isLegacy = (list: string[]) =>
  list.some(
    (c) =>
      /\.(VIEW|CREATE|EDIT)$/.test(c) ||
      LEGACY_MODULES[c.split(".")[0]!] !== undefined,
  );

/** Converts a role saved before module permissions existed. Roles saved since are returned unchanged. */
export function upgradeLegacy(role: {
  code: string;
  app?: string | null;
  permissionCodes: string[];
}): string[] {
  if (!isLegacy(role.permissionCodes)) return role.permissionCodes;
  const out = new Set<string>();
  for (const c of role.permissionCodes) {
    const [mod, act] = c.split(".") as [string, string];
    for (const key of LEGACY_MODULES[mod] ?? [])
      for (const a of LEGACY_ACTIONS[act] ?? [])
        if (BY_KEY.get(key)?.actions.includes(a)) out.add(`${key}.${a}`);
  }
  if ([...out].some((c) => !c.startsWith("APP_")))
    codes(["DASHBOARD"]).forEach((c) => out.add(c));
  // The old customer / astrologer roles had no wallet, booking or support codes — those routes were open to them.
  if (role.app === "app" || LEGACY_APP_ROLES.includes(role.code))
    codes(appKeysFor(role.code)).forEach((c) => out.add(c));
  return [...out].sort();
}
