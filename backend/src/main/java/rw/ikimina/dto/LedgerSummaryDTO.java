package rw.ikimina.dto;

public class LedgerSummaryDTO {
    private Double totalSharesEquityRwf;
    private Double totalSocialFundRwf;
    private Double totalActiveLoansPrincipalRwf;
    private Double totalLoansRepaidRwf;
    private Double netLiquidCashPoolRwf;
    private Integer totalMembersCount;
    private Integer activeLoansCount;
    private Integer pendingContributionsCount;

    public LedgerSummaryDTO() {}

    public Double getTotalSharesEquityRwf() { return totalSharesEquityRwf; }
    public void setTotalSharesEquityRwf(Double totalSharesEquityRwf) { this.totalSharesEquityRwf = totalSharesEquityRwf; }

    public Double getTotalSocialFundRwf() { return totalSocialFundRwf; }
    public void setTotalSocialFundRwf(Double totalSocialFundRwf) { this.totalSocialFundRwf = totalSocialFundRwf; }

    public Double getTotalActiveLoansPrincipalRwf() { return totalActiveLoansPrincipalRwf; }
    public void setTotalActiveLoansPrincipalRwf(Double totalActiveLoansPrincipalRwf) { this.totalActiveLoansPrincipalRwf = totalActiveLoansPrincipalRwf; }

    public Double getTotalLoansRepaidRwf() { return totalLoansRepaidRwf; }
    public void setTotalLoansRepaidRwf(Double totalLoansRepaidRwf) { this.totalLoansRepaidRwf = totalLoansRepaidRwf; }

    public Double getNetLiquidCashPoolRwf() { return netLiquidCashPoolRwf; }
    public void setNetLiquidCashPoolRwf(Double netLiquidCashPoolRwf) { this.netLiquidCashPoolRwf = netLiquidCashPoolRwf; }

    public Integer getTotalMembersCount() { return totalMembersCount; }
    public void setTotalMembersCount(Integer totalMembersCount) { this.totalMembersCount = totalMembersCount; }

    public Integer getActiveLoansCount() { return activeLoansCount; }
    public void setActiveLoansCount(Integer activeLoansCount) { this.activeLoansCount = activeLoansCount; }

    public Integer getPendingContributionsCount() { return pendingContributionsCount; }
    public void setPendingContributionsCount(Integer pendingContributionsCount) { this.pendingContributionsCount = pendingContributionsCount; }
}
