package rw.ikimina.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "system_policy")
public class SystemPolicy {
    @Id
    private Long id = 1L;

    @Column(nullable = false)
    private Double sharePriceRwf = 5000.0;

    @Column(nullable = false)
    private Double maxLoanMultiple = 3.0;

    @Column(nullable = false)
    private Double interestRatePercent = 5.0;

    @Column(nullable = false)
    private Integer maxDurationMonths = 12;

    @Column(nullable = false)
    private Double defaultLateFineRwf = 2000.0;

    @Column(nullable = false)
    private String cooperativeCode = "IKIMINA-BNR-2026-001";

    @Column(nullable = false)
    private boolean bnrComplianceAuditEnabled = true;

    private LocalDateTime updatedAt = LocalDateTime.now();
    private String updatedBy;

    public SystemPolicy() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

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

    public boolean isBnrComplianceAuditEnabled() { return bnrComplianceAuditEnabled; }
    public void setBnrComplianceAuditEnabled(boolean bnrComplianceAuditEnabled) { this.bnrComplianceAuditEnabled = bnrComplianceAuditEnabled; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public String getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(String updatedBy) { this.updatedBy = updatedBy; }
}

