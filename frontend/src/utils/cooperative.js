// Shared formatting, fallback dataset, CSV helpers, and reconciliation utilities.
// Mirrors exact Spring Boot DTO/Entity field names so online & offline modes stay consistent.

export const formatRwf = (amount) => {
  const num = Number(amount) || 0;
  return `${Math.round(num).toLocaleString('en-US')} RWF`;
};

export const formatCompactRwf = (amount) => {
  const num = Number(amount) || 0;
  if (Math.abs(num) >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M RWF`;
  if (Math.abs(num) >= 1_000) return `${(num / 1_000).toFixed(0)}k RWF`;
  return `${Math.round(num)} RWF`;
};

export const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const getInitials = (name) => {
  if (!name) return 'IK';
  const parts = name.replace(/^(Dr\.|Mr\.|Mrs\.|Ms\.)\s+/i, '').trim().split(/\s+/);
  return (parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '');
};

export const isAdminOrChief = (role) => role === 'ROLE_ADMIN' || role === 'ROLE_CHIEF';
export const isStaffRole = (role) =>
  role === 'ROLE_ACCOUNTANT' || role === 'ROLE_ADMIN' || role === 'ROLE_CHIEF';

export const getRoleLabel = (role) => {
  switch (role) {
    case 'ROLE_CHIEF':
      return 'Chief';
    case 'ROLE_ADMIN':
      return 'Admin';
    case 'ROLE_ACCOUNTANT':
      return 'Accountant';
    default:
      return 'Member';
  }
};

export const getRoleBadgeClass = (role) => {
  switch (role) {
    case 'ROLE_CHIEF':
    case 'ROLE_ADMIN':
      return 'badge badge-warning';
    case 'ROLE_ACCOUNTANT':
      return 'badge badge-info';
    default:
      return 'badge badge-success';
  }
};

export const getStatusBadgeClass = (status) => {
  switch (String(status || '').toUpperCase()) {
    case 'VERIFIED':
    case 'APPROVED':
    case 'DISBURSED':
    case 'REPAID':
    case 'COMPLIANT':
    case 'ACTIVE':
    case 'MATCHED':
      return 'badge badge-success';
    case 'PENDING':
    case 'APPLIED':
    case 'UNDER_REVIEW':
    case 'PENDING_REVIEW':
    case 'MISMATCH':
      return 'badge badge-warning';
    case 'REJECTED':
    case 'FLAGGED':
    case 'SUSPENDED':
    case 'ONLY_STATEMENT':
    case 'ONLY_SYSTEM':
      return 'badge badge-danger';
    default:
      return 'badge badge-neutral';
  }
};

export const formatPaymentMethod = (method) => {
  switch (method) {
    case 'MTN_MOMO':
      return 'MTN MoMo';
    case 'AIRTEL_MOMO':
    case 'AIRTEL_MONEY':
      return 'Airtel Money';
    case 'BANK_TRANSFER':
      return 'Bank Transfer';
    case 'CASH':
      return 'Cash';
    default:
      return String(method || '—').replace(/_/g, ' ');
  }
};

export const sanitizeCsvCell = (value) => {
  const str = value == null ? '' : String(value);
  let escaped = str.replace(/"/g, '""');
  if (escaped.length > 0 && ['=', '+', '-', '@', '\t', '\r'].includes(escaped[0])) {
    escaped = `'${escaped}`;
  }
  return `"${escaped}"`;
};

export const downloadCsv = (filename, headers, rows) => {
  const lines = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const isWithinTimeRange = (dateValue, range, customFrom, customTo) => {
  if (!dateValue || range === 'ALL') return true;
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return true;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (range === 'TODAY') return dt >= startOfToday;
  if (range === '7D') return dt >= new Date(now.getTime() - 7 * 86400000);
  if (range === '30D') return dt >= new Date(now.getTime() - 30 * 86400000);
  if (range === 'YEAR') return dt.getFullYear() === now.getFullYear();
  if (range === 'CUSTOM') {
    if (customFrom && dt < new Date(`${customFrom}T00:00:00`)) return false;
    if (customTo && dt > new Date(`${customTo}T23:59:59`)) return false;
  }
  return true;
};

export const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

// ---------------- Consistent Seed Data (Offline Fallback) ----------------
const daysAgoIso = (days, hour = 10, min = 30) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, min, 0, 0);
  return d.toISOString();
};

export const DEFAULT_POLICY = {
  sharePriceRwf: 5000,
  maxLoanMultiple: 3.0,
  interestRatePercent: 5.0,
  maxDurationMonths: 12,
  defaultLateFineRwf: 2000,
  cooperativeCode: 'IKIMINA-BNR-2026-001',
  bnrComplianceAuditEnabled: true,
};

export const DEFAULT_USERS = [
  {
    id: 1,
    fullName: 'Dr. Emmanuel Nshuti',
    email: 'admin@ikimina.rw',
    phoneNumber: '+250788100100',
    nationalId: '1198580012345678',
    role: 'ROLE_ADMIN',
    kycStatus: 'VERIFIED',
    sharesBalance: 300000,
    totalSharesCount: 60,
    socialFundBalance: 25000,
    active: true,
    createdAt: daysAgoIso(180),
  },
  {
    id: 2,
    fullName: 'Chantal Uwimana',
    email: 'accountant@ikimina.rw',
    phoneNumber: '+250788200200',
    nationalId: '1199080023456789',
    role: 'ROLE_ACCOUNTANT',
    kycStatus: 'VERIFIED',
    sharesBalance: 200000,
    totalSharesCount: 40,
    socialFundBalance: 15000,
    active: true,
    createdAt: daysAgoIso(170),
  },
  {
    id: 3,
    fullName: 'Marie Claire Uwase',
    email: 'marie.uwase@ikimina.rw',
    phoneNumber: '+250788300300',
    nationalId: '1199580034567890',
    role: 'ROLE_MEMBER',
    kycStatus: 'VERIFIED',
    sharesBalance: 120000,
    totalSharesCount: 24,
    socialFundBalance: 10000,
    active: true,
    createdAt: daysAgoIso(150),
  },
  {
    id: 4,
    fullName: 'Jean de Dieu Habimana',
    email: 'jean.habimana@ikimina.rw',
    phoneNumber: '+250788400400',
    nationalId: '1198880045678901',
    role: 'ROLE_MEMBER',
    kycStatus: 'VERIFIED',
    sharesBalance: 100000,
    totalSharesCount: 20,
    socialFundBalance: 7500,
    active: true,
    createdAt: daysAgoIso(140),
  },
  {
    id: 5,
    fullName: 'Solange Mukamana',
    email: 'solange.mukamana@ikimina.rw',
    phoneNumber: '+250788500500',
    nationalId: '1199280056789012',
    role: 'ROLE_MEMBER',
    kycStatus: 'VERIFIED',
    sharesBalance: 150000,
    totalSharesCount: 30,
    socialFundBalance: 12500,
    active: true,
    createdAt: daysAgoIso(120),
  },
  {
    id: 6,
    fullName: 'Patrick Niyonzima',
    email: 'patrick.niyonzima@ikimina.rw',
    phoneNumber: '+250788600600',
    nationalId: '1199480067890123',
    role: 'ROLE_MEMBER',
    kycStatus: 'PENDING',
    sharesBalance: 50000,
    totalSharesCount: 10,
    socialFundBalance: 5000,
    active: true,
    createdAt: daysAgoIso(45),
  },
];

export const DEFAULT_CONTRIBUTIONS = [
  {
    id: 1,
    user: DEFAULT_USERS[2],
    amount: 25000,
    type: 'SHARES',
    paymentMethod: 'MTN_MOMO',
    transactionReference: 'MOMO-882910-MC',
    contributionDate: daysAgoIso(10, 10, 15),
    status: 'VERIFIED',
    verifiedBy: 'accountant@ikimina.rw',
    verificationNote: 'Matched MTN MoMo receipt',
    verifiedDate: daysAgoIso(10, 11, 0),
    proofDocumentName: 'momo-receipt-882910.pdf',
  },
  {
    id: 2,
    user: DEFAULT_USERS[2],
    amount: 5000,
    type: 'SOCIAL_FUND',
    paymentMethod: 'MTN_MOMO',
    transactionReference: 'MOMO-882911-MC',
    contributionDate: daysAgoIso(10, 10, 22),
    status: 'VERIFIED',
    verifiedBy: 'accountant@ikimina.rw',
    verifiedDate: daysAgoIso(10, 11, 5),
  },
  {
    id: 3,
    user: DEFAULT_USERS[3],
    amount: 50000,
    type: 'SHARES',
    paymentMethod: 'BANK_TRANSFER',
    transactionReference: 'BK-TRF-00912',
    contributionDate: daysAgoIso(5, 14, 40),
    status: 'VERIFIED',
    verifiedBy: 'accountant@ikimina.rw',
    verifiedDate: daysAgoIso(5, 15, 20),
    proofDocumentName: 'bk-slip-00912.png',
  },
  {
    id: 4,
    user: DEFAULT_USERS[4],
    amount: 15000,
    type: 'SHARES',
    paymentMethod: 'MTN_MOMO',
    transactionReference: 'MOMO-991023-SL',
    contributionDate: daysAgoIso(2, 9, 10),
    status: 'PENDING',
  },
  {
    id: 5,
    user: DEFAULT_USERS[5],
    amount: 10000,
    type: 'SHARES',
    paymentMethod: 'CASH',
    transactionReference: 'CASH-RCPT-004',
    contributionDate: daysAgoIso(1, 16, 0),
    status: 'PENDING',
  },
  {
    id: 6,
    user: DEFAULT_USERS[2],
    amount: 20000,
    type: 'SHARES',
    paymentMethod: 'AIRTEL_MOMO',
    transactionReference: 'AIR-774120-MC',
    contributionDate: daysAgoIso(28, 12, 30),
    status: 'VERIFIED',
    verifiedBy: 'accountant@ikimina.rw',
    verifiedDate: daysAgoIso(28, 13, 0),
  },
];

export const DEFAULT_LOANS = [
  {
    id: 1,
    user: DEFAULT_USERS[2],
    principalAmount: 100000,
    interestRate: 5.0,
    durationMonths: 6,
    monthlyInstallment: 17500,
    totalRepayable: 105000,
    amountRepaid: 21000,
    purpose: 'Small retail business inventory expansion',
    guarantorName: 'Eric Habimana',
    guarantorPhone: '+250788700700',
    status: 'DISBURSED',
    appliedDate: daysAgoIso(20, 9, 0),
    reviewedBy: 'accountant@ikimina.rw',
    reviewedDate: daysAgoIso(18, 11, 0),
    disbursedDate: daysAgoIso(17, 14, 0),
    reviewNote: 'Verified 3x share collateral cover.',
  },
  {
    id: 2,
    user: DEFAULT_USERS[3],
    principalAmount: 200000,
    interestRate: 5.0,
    durationMonths: 12,
    monthlyInstallment: 17500,
    totalRepayable: 210000,
    amountRepaid: 0,
    purpose: 'Agricultural fertilizer purchase for Season B',
    guarantorName: 'Alice Uwamahoro',
    guarantorPhone: '+250788800800',
    status: 'UNDER_REVIEW',
    appliedDate: daysAgoIso(3, 15, 20),
  },
  {
    id: 3,
    user: DEFAULT_USERS[4],
    principalAmount: 150000,
    interestRate: 5.0,
    durationMonths: 6,
    monthlyInstallment: 26250,
    totalRepayable: 157500,
    amountRepaid: 0,
    purpose: 'Tailoring workshop sewing machines',
    guarantorName: 'Paul Kagabo',
    guarantorPhone: '+250788900112',
    status: 'APPLIED',
    appliedDate: daysAgoIso(1, 11, 10),
  },
  {
    id: 4,
    user: DEFAULT_USERS[5],
    principalAmount: 80000,
    interestRate: 5.0,
    durationMonths: 4,
    monthlyInstallment: 21000,
    totalRepayable: 84000,
    amountRepaid: 84000,
    purpose: 'School fees bridging credit',
    guarantorName: 'Solange Mukamana',
    guarantorPhone: '+250788500500',
    status: 'REPAID',
    appliedDate: daysAgoIso(95, 10, 0),
    reviewedBy: 'accountant@ikimina.rw',
    disbursedDate: daysAgoIso(93, 13, 0),
  },
  {
    id: 5,
    user: DEFAULT_USERS[5],
    principalAmount: 250000,
    interestRate: 5.0,
    durationMonths: 12,
    monthlyInstallment: 21875,
    totalRepayable: 262500,
    amountRepaid: 0,
    purpose: 'Motorcycle purchase request',
    guarantorName: 'Eric Habimana',
    guarantorPhone: '+250788700700',
    status: 'REJECTED',
    appliedDate: daysAgoIso(15, 10, 45),
    reviewedBy: 'accountant@ikimina.rw',
    reviewNote: 'Exceeds 3x verified share balance limit.',
  },
];

export const DEFAULT_REPAYMENTS = [
  {
    id: 1,
    loan: DEFAULT_LOANS[0],
    user: DEFAULT_USERS[2],
    amountPaid: 10500,
    paymentMethod: 'MTN_MOMO',
    transactionReference: 'MOMO-REP-5541',
    repaymentDate: daysAgoIso(7, 13, 15),
    receivedBy: 'accountant@ikimina.rw',
  },
  {
    id: 2,
    loan: DEFAULT_LOANS[0],
    user: DEFAULT_USERS[2],
    amountPaid: 10500,
    paymentMethod: 'MTN_MOMO',
    transactionReference: 'MOMO-REP-5542',
    repaymentDate: daysAgoIso(2, 11, 30),
    receivedBy: 'accountant@ikimina.rw',
  },
];

export const DEFAULT_AUDIT_LOGS = [
  {
    id: 101,
    timestamp: daysAgoIso(10, 11, 0),
    eventType: 'CONTRIBUTION_VERIFIED',
    actorEmail: 'accountant@ikimina.rw',
    actorRole: 'ROLE_ACCOUNTANT',
    actionSummary: 'Verified Umusanzu share deposit of 25,000 RWF (5 shares) for Marie Claire Uwase via MTN MoMo',
    entityReference: 'MOMO-882910-MC',
    regulatoryStatus: 'COMPLIANT',
  },
  {
    id: 102,
    timestamp: daysAgoIso(5, 15, 20),
    eventType: 'CONTRIBUTION_VERIFIED',
    actorEmail: 'accountant@ikimina.rw',
    actorRole: 'ROLE_ACCOUNTANT',
    actionSummary: 'Verified Bank Transfer share deposit of 50,000 RWF (10 shares) for Jean de Dieu Habimana',
    entityReference: 'BK-TRF-00912',
    regulatoryStatus: 'COMPLIANT',
  },
  {
    id: 103,
    timestamp: daysAgoIso(3, 15, 20),
    eventType: 'LOAN_APPLIED',
    actorEmail: 'jean.habimana@ikimina.rw',
    actorRole: 'ROLE_MEMBER',
    actionSummary: 'Applied for cooperative loan LOAN-2 of 200,000 RWF (12 months)',
    entityReference: 'LOAN-2',
    regulatoryStatus: 'PENDING_REVIEW',
  },
  {
    id: 104,
    timestamp: daysAgoIso(2, 11, 30),
    eventType: 'LOAN_REPAYMENT',
    actorEmail: 'marie.uwase@ikimina.rw',
    actorRole: 'ROLE_MEMBER',
    actionSummary: 'Recorded repayment installment of 10,500 RWF for LOAN-1 via MTN MoMo',
    entityReference: 'MOMO-REP-5542',
    regulatoryStatus: 'COMPLIANT',
  },
  {
    id: 105,
    timestamp: daysAgoIso(1, 11, 10),
    eventType: 'LOAN_APPLIED',
    actorEmail: 'solange.mukamana@ikimina.rw',
    actorRole: 'ROLE_MEMBER',
    actionSummary: 'Applied for cooperative loan LOAN-3 of 150,000 RWF (6 months)',
    entityReference: 'LOAN-3',
    regulatoryStatus: 'PENDING_REVIEW',
  },
  {
    id: 106,
    timestamp: daysAgoIso(15, 16, 10),
    eventType: 'LOAN_REJECTED',
    actorEmail: 'accountant@ikimina.rw',
    actorRole: 'ROLE_ACCOUNTANT',
    actionSummary: 'Rejected LOAN-5 (250,000 RWF) for Patrick Niyonzima — exceeds 3x share limit',
    entityReference: 'LOAN-5',
    regulatoryStatus: 'FLAGGED',
  },
];

export const DEFAULT_NOTIFICATIONS = [
  {
    id: 'n-assembly',
    title: 'General Assembly Meeting Scheduled',
    message: 'Quarterly cooperative General Assembly will be held on Friday at 17:00 EAT. Review share dividends and loan pool metrics before attending.',
    category: 'GOVERNANCE',
    date: daysAgoIso(0, 8, 30),
    read: false,
    roles: ['ROLE_MEMBER', 'ROLE_ACCOUNTANT', 'ROLE_ADMIN', 'ROLE_CHIEF'],
  },
  {
    id: 'n-policy',
    title: 'Interest & Share Policy Confirmed',
    message: 'Unit share price remains 5,000 RWF with 3.0x maximum borrowing multiple and 5.0% flat cooperative loan interest rate.',
    category: 'POLICY',
    date: daysAgoIso(3, 14, 0),
    read: true,
    roles: ['ROLE_MEMBER', 'ROLE_ACCOUNTANT', 'ROLE_ADMIN', 'ROLE_CHIEF'],
  },
  {
    id: 'n-reconcile',
    title: 'Monthly Bank & MoMo Reconciliation Reminder',
    message: 'Upload your latest MTN MoMo and Bank of Kigali CSV statements in the Reconciliation tab to verify ledger accuracy.',
    category: 'TREASURY',
    date: daysAgoIso(1, 9, 0),
    read: false,
    roles: ['ROLE_ACCOUNTANT', 'ROLE_ADMIN', 'ROLE_CHIEF'],
  },
];

export function computeSummaryFromData(members, contributions, loans, repayments) {
  const totalSharesEquityRwf = members.reduce((acc, m) => acc + (Number(m.sharesBalance) || 0), 0);
  const totalSocialFundRwf = members.reduce((acc, m) => acc + (Number(m.socialFundBalance) || 0), 0);
  const totalActiveLoansPrincipalRwf = loans
    .filter((l) => l.status === 'DISBURSED' || l.status === 'APPROVED')
    .reduce((acc, l) => acc + (Number(l.principalAmount) || 0), 0);
  const totalLoansRepaidRwf = loans.reduce((acc, l) => acc + (Number(l.amountRepaid) || 0), 0);
  const netLiquidCashPoolRwf =
    totalSharesEquityRwf + totalSocialFundRwf + totalLoansRepaidRwf - totalActiveLoansPrincipalRwf;

  return {
    totalSharesEquityRwf,
    totalSocialFundRwf,
    totalActiveLoansPrincipalRwf,
    totalLoansRepaidRwf,
    netLiquidCashPoolRwf,
    totalMembersCount: members.length,
    activeLoansCount: loans.filter((l) => l.status === 'DISBURSED' || l.status === 'APPROVED').length,
    pendingContributionsCount: contributions.filter((c) => c.status === 'PENDING').length,
    pendingLoansCount: loans.filter((l) => l.status === 'APPLIED' || l.status === 'UNDER_REVIEW').length,
    repaymentsCount: repayments.length,
  };
}

// Build normalized system transaction list (used by Admin Report & Reconciliation)
export function buildUnifiedTransactions(contributions = [], loans = [], repayments = []) {
  const rows = [];

  contributions.forEach((c) => {
    rows.push({
      id: `CONTRIB-${c.id}`,
      rawId: c.id,
      date: c.contributionDate,
      reference: c.transactionReference || `CONTRIB-${c.id}`,
      memberName: c.user?.fullName || `Member #${c.user?.id || '—'}`,
      memberEmail: c.user?.email || '',
      category: c.type === 'SOCIAL_FUND' ? 'SOCIAL_FUND' : 'SHARE_DEPOSIT',
      direction: 'CREDIT',
      amount: Number(c.amount) || 0,
      channel: c.paymentMethod,
      status: c.status,
      proofDocumentName: c.proofDocumentName || null,
      proofDocumentData: c.proofDocumentData || null,
      description:
        c.type === 'SOCIAL_FUND'
          ? 'Social welfare fund deposit'
          : 'Umusanzu share contribution',
    });
  });

  repayments.forEach((r) => {
    rows.push({
      id: `REPAY-${r.id}`,
      rawId: r.id,
      date: r.repaymentDate,
      reference: r.transactionReference || `REPAY-${r.id}`,
      memberName: r.user?.fullName || r.loan?.user?.fullName || '—',
      memberEmail: r.user?.email || '',
      category: 'LOAN_REPAYMENT',
      direction: 'CREDIT',
      amount: Number(r.amountPaid) || 0,
      channel: r.paymentMethod,
      status: 'VERIFIED',
      description: `Loan repayment (LOAN-${r.loan?.id || '—'})`,
    });
  });

  loans
    .filter((l) => l.status === 'DISBURSED' || l.status === 'REPAID')
    .forEach((l) => {
      rows.push({
        id: `LOAN-DISB-${l.id}`,
        rawId: l.id,
        date: l.disbursedDate || l.reviewedDate || l.appliedDate,
        reference: `LOAN-${l.id}`,
        memberName: l.user?.fullName || '—',
        memberEmail: l.user?.email || '',
        category: 'LOAN_DISBURSEMENT',
        direction: 'DEBIT',
        amount: Number(l.principalAmount) || 0,
        channel: 'BANK_TRANSFER',
        status: l.status,
        description: l.purpose || 'Cooperative loan disbursement',
      });
    });

  return rows.sort((a, b) => new Date(b.date) - new Date(a.date));
}

// ---------------- Loan Deadline, Profit & Cumulative Cap Helpers ----------------
export function calculateLoanDeadline(loan) {
  if (!loan) return null;
  if (loan.dueDate) return new Date(loan.dueDate);
  const baseStr = loan.disbursedDate || loan.appliedDate;
  if (!baseStr) return null;
  const base = new Date(baseStr);
  if (Number.isNaN(base.getTime())) return null;
  const months = Number(loan.durationMonths) || 1;
  const due = new Date(base);
  due.setMonth(due.getMonth() + months);
  return due;
}

export function isLoanOverdue(loan) {
  if (!loan) return false;
  if (loan.status === 'REPAID' || loan.status === 'REJECTED') return false;
  const due = calculateLoanDeadline(loan);
  if (!due) return false;
  return due.getTime() < Date.now() && (Number(loan.amountRepaid) || 0) < (Number(loan.totalRepayable) || Number(loan.principalAmount) || 0);
}

export function calculateLoanProfit(loan) {
  if (!loan) return 0;
  const principal = Number(loan.principalAmount) || 0;
  const totalRepayable = Number(loan.totalRepayable) || principal * (1 + (Number(loan.interestRate) || 5) / 100);
  return Math.max(0, totalRepayable - principal);
}

export function calculateMemberLoanEligibility(user, allLoans = [], policy = DEFAULT_POLICY) {
  const sharesBalance = Number(user?.sharesBalance) || 0;
  const maxLoanMultiple = Number(policy?.maxLoanMultiple) || 3.0;
  const maxTotalLoanAllowed = sharesBalance * maxLoanMultiple;

  const userLoans = allLoans.filter(
    (l) => !l.user || l.user.email === user?.email || (user?.id && l.user.id === user.id)
  );

  const existingPendingPrincipal = userLoans
    .filter((l) => l.status === 'APPLIED' || l.status === 'UNDER_REVIEW' || l.status === 'APPROVED')
    .reduce((acc, l) => acc + (Number(l.principalAmount) || 0), 0);

  const existingActivePrincipal = userLoans
    .filter((l) => l.status === 'DISBURSED')
    .reduce((acc, l) => {
      const principal = Number(l.principalAmount) || 0;
      const repaid = Number(l.amountRepaid) || 0;
      return acc + Math.max(0, principal - repaid);
    }, 0);

  const pendingLoansCount = userLoans.filter(
    (l) => l.status === 'APPLIED' || l.status === 'UNDER_REVIEW' || l.status === 'APPROVED'
  ).length;

  const totalCommitted = existingPendingPrincipal + existingActivePrincipal;
  const remainingAvailable = Math.max(0, maxTotalLoanAllowed - totalCommitted);

  return {
    sharesBalance,
    maxLoanMultiple,
    maxTotalLoanAllowed,
    existingPendingPrincipal,
    existingActivePrincipal,
    pendingLoansCount,
    totalCommitted,
    remainingAvailable,
    canBorrow: remainingAvailable > 0,
  };
}


