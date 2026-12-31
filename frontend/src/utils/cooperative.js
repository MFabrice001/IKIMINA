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

// SpreadsheetML is a native Excel workbook format and needs no external library.
export const downloadExcel = (filename, headers, rows) => {
  const xmlEscape = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const rowXml = (cells, header = false) => `<Row>${cells.map((cell) => `<Cell${header ? ' ss:StyleID="Header"' : ''}><Data ss:Type="String">${xmlEscape(cell)}</Data></Cell>`).join('')}</Row>`;
  const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="Header"><Font ss:Bold="1"/></Style></Styles><Worksheet ss:Name="Report"><Table>${rowXml(headers, true)}${rows.map((row) => rowXml(row)).join('')}</Table></Worksheet></Workbook>`;
  const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.replace(/\.xlsx$/i, '.xls');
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
import { DEFAULT_POLICY, DEFAULT_USERS, DEFAULT_CONTRIBUTIONS, DEFAULT_LOANS, DEFAULT_REPAYMENTS, DEFAULT_AUDIT_LOGS, DEFAULT_NOTIFICATIONS } from '../data/mockData.js';
export { DEFAULT_POLICY, DEFAULT_USERS, DEFAULT_CONTRIBUTIONS, DEFAULT_LOANS, DEFAULT_REPAYMENTS, DEFAULT_AUDIT_LOGS, DEFAULT_NOTIFICATIONS } from '../data/mockData.js';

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


