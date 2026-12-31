package rw.ikimina.dto;

import rw.ikimina.model.Contribution;

public class AccountantShareRequest {
    private Long userId;
    private Double amount;
    private Contribution.ContributionType type = Contribution.ContributionType.SHARES;
    private Contribution.PaymentMethod paymentMethod = Contribution.PaymentMethod.MTN_MOMO;
    private String transactionReference;
    private String note;
    private String proofDocumentName;
    private String proofDocumentType;
    private String proofDocumentData;

    public AccountantShareRequest() {}

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public Double getAmount() { return amount; }
    public void setAmount(Double amount) { this.amount = amount; }

    public Contribution.ContributionType getType() { return type; }
    public void setType(Contribution.ContributionType type) { this.type = type; }

    public Contribution.PaymentMethod getPaymentMethod() { return paymentMethod; }
    public void setPaymentMethod(Contribution.PaymentMethod paymentMethod) { this.paymentMethod = paymentMethod; }

    public String getTransactionReference() { return transactionReference; }
    public void setTransactionReference(String transactionReference) { this.transactionReference = transactionReference; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }

    public String getProofDocumentName() { return proofDocumentName; }
    public void setProofDocumentName(String proofDocumentName) { this.proofDocumentName = proofDocumentName; }

    public String getProofDocumentType() { return proofDocumentType; }
    public void setProofDocumentType(String proofDocumentType) { this.proofDocumentType = proofDocumentType; }

    public String getProofDocumentData() { return proofDocumentData; }
    public void setProofDocumentData(String proofDocumentData) { this.proofDocumentData = proofDocumentData; }
}

