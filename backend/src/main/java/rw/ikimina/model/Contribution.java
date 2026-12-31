package rw.ikimina.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "contributions")
public class Contribution {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private Double amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ContributionType type;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PaymentMethod paymentMethod;

    @Column(nullable = false)
    private String transactionReference;

    @Column(nullable = false)
    private LocalDateTime contributionDate = LocalDateTime.now();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private VerificationStatus status = VerificationStatus.PENDING;

    private String verifiedBy;
    private String verificationNote;
    private LocalDateTime verifiedDate;

    private String recordedBy;
    private String proofDocumentName;
    private String proofDocumentType;

    @Column(columnDefinition = "TEXT")
    private String proofDocumentData;

    public Contribution() {}

    public Contribution(User user, Double amount, ContributionType type, PaymentMethod paymentMethod, String transactionReference) {
        this.user = user;
        this.amount = amount;
        this.type = type;
        this.paymentMethod = paymentMethod;
        this.transactionReference = transactionReference;
        this.contributionDate = LocalDateTime.now();
        this.status = VerificationStatus.PENDING;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public Double getAmount() { return amount; }
    public void setAmount(Double amount) { this.amount = amount; }

    public ContributionType getType() { return type; }
    public void setType(ContributionType type) { this.type = type; }

    public PaymentMethod getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(PaymentMethod paymentMethod) { this.paymentMethod = paymentMethod; }

    public String getTransactionReference() { return transactionReference; }
    public void setTransactionReference(String transactionReference) { this.transactionReference = transactionReference; }

    public LocalDateTime getContributionDate() { return contributionDate; }
    public void setContributionDate(LocalDateTime contributionDate) { this.contributionDate = contributionDate; }

    public VerificationStatus getStatus() { return status; }
    public void setStatus(VerificationStatus status) { this.status = status; }

    public String getVerifiedBy() { return verifiedBy; }
    public void setVerifiedBy(String verifiedBy) { this.verifiedBy = verifiedBy; }

    public String getVerificationNote() { return verificationNote; }
    public void setVerificationNote(String verificationNote) { this.verificationNote = verificationNote; }

    public LocalDateTime getVerifiedDate() { return verifiedDate; }
    public void setVerifiedDate(LocalDateTime verifiedDate) { this.verifiedDate = verifiedDate; }

    public String getRecordedBy() { return recordedBy; }
    public void setRecordedBy(String recordedBy) { this.recordedBy = recordedBy; }

    public String getProofDocumentName() { return proofDocumentName; }
    public void setProofDocumentName(String proofDocumentName) { this.proofDocumentName = proofDocumentName; }

    public String getProofDocumentType() { return proofDocumentType; }
    public void setProofDocumentType(String proofDocumentType) { this.proofDocumentType = proofDocumentType; }

    public String getProofDocumentData() { return proofDocumentData; }
    public void setProofDocumentData(String proofDocumentData) { this.proofDocumentData = proofDocumentData; }

    public enum ContributionType {
        SHARES,
        SOCIAL_FUND,
        FINE
    }

    public enum PaymentMethod {
        MTN_MOMO,
        AIRTEL_MOMO,
        CASH,
        BANK_TRANSFER
    }

    public enum VerificationStatus {
        PENDING,
        VERIFIED,
        REJECTED
    }
}
