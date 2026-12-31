package rw.ikimina.dto;

public class CreateMemberRequest {
    private String fullName;
    private String phoneNumber;
    private String email;
    private String role;
    private String nationalId;
    private String password;
    private Integer initialSharesCount;

    public CreateMemberRequest() {}

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getPhoneNumber() { return phoneNumber; }
    public void setPhoneNumber(String phoneNumber) { this.phoneNumber = phoneNumber; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public String getNationalId() { return nationalId; }
    public void setNationalId(String nationalId) { this.nationalId = nationalId; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public Integer getInitialSharesCount() { return initialSharesCount; }
    public void setInitialSharesCount(Integer initialSharesCount) { this.initialSharesCount = initialSharesCount; }
}

