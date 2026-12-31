package rw.ikimina.dto;

public class PolicyDTO {
    private Double sharePriceRwf = 5000.0;
    private Double maxLoanMultiple = 3.0;
    private Double interestRatePercent = 5.0;
    private Integer maxDurationMonths = 12;
    private Double defaultLateFineRwf = 2000.0;
    private String cooperativeCode = "IKIMINA-BNR-2026-001";
    private boolean bnrComplianceAuditEnabled = true;

    public PolicyDTO() {}

    public Double getSharePriceRwf() { return sharePriceRwf; }
    public void setSharePriceRwf(Double sharePriceRwf) { this.sharePriceRwf = sharePriceRwf; }

    public Double getMaxLoanMultiple() { return maxLoanMultiple; }
    public void setMaxLoanMultiple(Double maxLoanMultiple) { this.maxLoanMultiple = maxLoanMultiple; }

    public Double getInterestRatePercent() { return interestRatePercent; }
    public void setInterestRatePercent(Double interestRatePercent) { this.interestRatePercent = interestRatePercent; }

    public Integer getMaxDurationMonths() { return maxDurationMonths; }
    public void setMaxDurationMonths(Integer maxDurationMonths) { this.maxDurationMonths = maxDurationMonths; }

    public Double getDefaultLateFineRwf() { return defaultLateFineRwf; }
    public void setDefaultLateFineRwf(Double defaultLateFineRwf) { this.defaultLateFineRwf = defaultLateFineRwf; }

    public String getCooperativeCode() { return cooperativeCode; }
    public void setCooperativeCode(String cooperativeCode) { this.cooperativeCode = cooperativeCode; }

    public String getBnrSandboxInstitutionId() { return cooperativeCode; }
    public void setBnrSandboxInstitutionId(String cooperativeCode) { this.cooperativeCode = cooperativeCode; }

    public boolean isBnrComplianceAuditEnabled() { return bnrComplianceAuditEnabled; }
    public void setBnrComplianceAuditEnabled(boolean bnrComplianceAuditEnabled) { this.bnrComplianceAuditEnabled = bnrComplianceAuditEnabled; }
}
