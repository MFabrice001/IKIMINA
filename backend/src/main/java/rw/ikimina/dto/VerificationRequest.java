package rw.ikimina.dto;

public class VerificationRequest {
    private boolean approved;
    private String note;

    public VerificationRequest() {}

    public boolean isApproved() { return approved; }
    public void setApproved(boolean approved) { this.approved = approved; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
}
