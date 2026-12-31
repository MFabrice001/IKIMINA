package rw.ikimina.dto;

import rw.ikimina.model.Loan;

public class LoanReviewRequest {
    private Loan.LoanStatus status;
    private String reviewNote;

    public LoanReviewRequest() {}

    public Loan.LoanStatus getStatus() { return status; }
    public void setStatus(Loan.LoanStatus status) { this.status = status; }

    public String getReviewNote() { return reviewNote; }
    public void setReviewNote(String reviewNote) { this.reviewNote = reviewNote; }
}
