package rw.ikimina.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "loans")
public class Loan {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private Double principalAmount;

    @Column(nullable = false)
    private Double interestRate = 5.0; // 5% flat cooperative interest

    @Column(nullable = false)
    private Integer durationMonths;

    @Column(nullable = false)
    private Double monthlyInstallment;

    @Column(nullable = false)
    private Double totalRepayable;

    @Column(nullable = false)
    private Double amountRepaid = 0.0;

    @Column(nullable = false)
    private String purpose;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private LoanStatus status = LoanStatus.APPLIED;

    private String guarantorName;
    private String guarantorPhone;

    @Column(nullable = false)
    private LocalDateTime appliedDate = LocalDateTime.now();

    private LocalDateTime reviewedDate;
    private String reviewedBy;
    private String reviewNote;
    private LocalDateTime disbursedDate;
    private LocalDateTime dueDate;

    public Loan() {}

    public Loan(User user, Double principalAmount, Integer durationMonths, String purpose, String guarantorName, String guarantorPhone) {
        this.user = user;
        this.principalAmount = principalAmount;
        this.durationMonths = durationMonths;
        this.purpose = purpose;
        this.guarantorName = guarantorName;
        this.guarantorPhone = guarantorPhone;
        this.interestRate = 5.0;
        this.totalRepayable = principalAmount * (1 + (interestRate / 100.0));
        this.monthlyInstallment = totalRepayable / durationMonths;
        this.amountRepaid = 0.0;
        this.status = LoanStatus.APPLIED;
        this.appliedDate = LocalDateTime.now();
        this.dueDate = this.appliedDate.plusMonths(durationMonths != null ? durationMonths : 1);
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public Double getPrincipalAmount() { return principalAmount; }
    public void setPrincipalAmount(Double principalAmount) { this.principalAmount = principalAmount; }

    public Double getInterestRate() { return interestRate; }
    public void setInterestRate(Double interestRate) { this.interestRate = interestRate; }

    public Integer getDurationMonths() { return durationMonths; }
    public void setDurationMonths(Integer durationMonths) { this.durationMonths = durationMonths; }

    public Double getMonthlyInstallment() { return monthlyInstallment; }
    public void setMonthlyInstallment(Double monthlyInstallment) { this.monthlyInstallment = monthlyInstallment; }

    public Double getTotalRepayable() { return totalRepayable; }
    public void setTotalRepayable(Double totalRepayable) { this.totalRepayable = totalRepayable; }

    public Double getAmountRepaid() { return amountRepaid; }
    public void setAmountRepaid(Double amountRepaid) { this.amountRepaid = amountRepaid; }

    public String getPurpose() { return purpose; }
    public void setPurpose(String purpose) { this.purpose = purpose; }

    public LoanStatus getStatus() { return status; }
    public void setStatus(LoanStatus status) { this.status = status; }

    public String getGuarantorName() { return guarantorName; }
    public void setGuarantorName(String guarantorName) { this.guarantorName = guarantorName; }

    public String getGuarantorPhone() { return guarantorPhone; }
    public void setGuarantorPhone(String guarantorPhone) { this.guarantorPhone = guarantorPhone; }

    public LocalDateTime getAppliedDate() { return appliedDate; }
    public void setAppliedDate(LocalDateTime appliedDate) { this.appliedDate = appliedDate; }

    public LocalDateTime getReviewedDate() { return reviewedDate; }
    public void setReviewedDate(LocalDateTime reviewedDate) { this.reviewedDate = reviewedDate; }

    public String getReviewedBy() { return reviewedBy; }
    public void setReviewedBy(String reviewedBy) { this.reviewedBy = reviewedBy; }

    public String getReviewNote() { return reviewNote; }
    public void setReviewNote(String reviewNote) { this.reviewNote = reviewNote; }

    public LocalDateTime getDisbursedDate() { return disbursedDate; }
    public void setDisbursedDate(LocalDateTime disbursedDate) { this.disbursedDate = disbursedDate; }

    public LocalDateTime getDueDate() {
        if (dueDate != null) return dueDate;
        LocalDateTime base = disbursedDate != null ? disbursedDate : appliedDate;
        if (base == null || durationMonths == null) return null;
        return base.plusMonths(durationMonths);
    }
    public void setDueDate(LocalDateTime dueDate) { this.dueDate = dueDate; }

    public Double getProfitAmount() {
        if (totalRepayable == null || principalAmount == null) return 0.0;
        return Math.max(0.0, totalRepayable - principalAmount);
    }

    public enum LoanStatus {
        APPLIED,
        UNDER_REVIEW,
        APPROVED,
        DISBURSED,
        REPAID,
        REJECTED
    }
}
