import React from 'react';
import { DollarSign, ShieldAlert, Users, TrendingUp } from 'lucide-react';

export default function StatsRibbon({ summary }) {
  if (!summary) return null;

  const formatRwf = (val) => {
    return (val || 0).toLocaleString() + ' RWF';
  };

  return (
    <div className="stats-ribbon">
      <div className="stat-card">
        <div className="stat-label">
          <span>Total Shares Equity</span>
          <TrendingUp size={18} color="#0E3A2F" />
        </div>
        <div className="stat-value">{formatRwf(summary.totalSharesEquityRwf)}</div>
        <div className="stat-sub">+100% verified Umusanzu collateral</div>
      </div>

      <div className="stat-card">
        <div className="stat-label">
          <span>Active Loan Portfolio</span>
          <DollarSign size={18} color="#D97706" />
        </div>
        <div className="stat-value">{formatRwf(summary.totalActiveLoansPrincipalRwf)}</div>
        <div className="stat-sub">{summary.activeLoansCount || 0} active cooperative loans</div>
      </div>

      <div className="stat-card">
        <div className="stat-label">
          <span>Net Liquid Pool</span>
          <ShieldAlert size={18} color="#10B981" />
        </div>
        <div className="stat-value">{formatRwf(summary.netLiquidCashPoolRwf)}</div>
        <div className="stat-sub">Available for new loan disbursement</div>
      </div>

      <div className="stat-card">
        <div className="stat-label">
          <span>Verified Members</span>
          <Users size={18} color="#3B82F6" />
        </div>
        <div className="stat-value">{summary.totalMembersCount || 0}</div>
        <div className="stat-sub">{summary.pendingContributionsCount || 0} pending contribution reviews</div>
      </div>
    </div>
  );
}
