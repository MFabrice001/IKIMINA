package rw.ikimina.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "users")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String fullName;

    @Column(nullable = false, unique = true)
    private String email;

    @JsonIgnore
    @Column(nullable = false)
    private String password;

    @Column(nullable = false)
    private String phoneNumber;

    private String whatsappNumber;

    @Column(nullable = false)
    private boolean emailNotificationsEnabled = true;

    @Column(nullable = false)
    private boolean whatsappNotificationsEnabled = true;

    @Column(nullable = false)
    private boolean inAppNotificationsEnabled = true;

    @Column(nullable = false, unique = true)
    private String nationalId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private KycStatus kycStatus;

    @Column(nullable = false)
    private Double sharesBalance = 0.0;

    @Column(nullable = false)
    private Double socialFundBalance = 0.0;

    @Column(nullable = false)
    private Integer totalSharesCount = 0;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(nullable = false)
    private boolean active = true;

    public User() {}

    public User(String fullName, String email, String password, String phoneNumber, String nationalId, Role role, KycStatus kycStatus) {
        this.fullName = fullName;
        this.email = email;
        this.password = password;
        this.phoneNumber = phoneNumber;
        this.nationalId = nationalId;
        this.role = role;
        this.kycStatus = kycStatus;
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getPhoneNumber() { return phoneNumber; }
    public void setPhoneNumber(String phoneNumber) { this.phoneNumber = phoneNumber; }

    public String getWhatsappNumber() { return whatsappNumber != null && !whatsappNumber.isBlank() ? whatsappNumber : phoneNumber; }
    public void setWhatsappNumber(String whatsappNumber) { this.whatsappNumber = whatsappNumber; }

    public boolean isEmailNotificationsEnabled() { return emailNotificationsEnabled; }
    public void setEmailNotificationsEnabled(boolean emailNotificationsEnabled) { this.emailNotificationsEnabled = emailNotificationsEnabled; }

    public boolean isWhatsappNotificationsEnabled() { return whatsappNotificationsEnabled; }
    public void setWhatsappNotificationsEnabled(boolean whatsappNotificationsEnabled) { this.whatsappNotificationsEnabled = whatsappNotificationsEnabled; }

    public boolean isInAppNotificationsEnabled() { return inAppNotificationsEnabled; }
    public void setInAppNotificationsEnabled(boolean inAppNotificationsEnabled) { this.inAppNotificationsEnabled = inAppNotificationsEnabled; }

    public String getNationalId() { return nationalId; }
    public void setNationalId(String nationalId) { this.nationalId = nationalId; }

    public Role getRole() { return role; }
    public void setRole(Role role) { this.role = role; }

    public KycStatus getKycStatus() { return kycStatus; }
    public void setKycStatus(KycStatus kycStatus) { this.kycStatus = kycStatus; }

    public Double getSharesBalance() { return sharesBalance; }
    public void setSharesBalance(Double sharesBalance) { this.sharesBalance = sharesBalance; }

    public Double getSocialFundBalance() { return socialFundBalance; }
    public void setSocialFundBalance(Double socialFundBalance) { this.socialFundBalance = socialFundBalance; }

    public Integer getTotalSharesCount() { return totalSharesCount; }
    public void setTotalSharesCount(Integer totalSharesCount) { this.totalSharesCount = totalSharesCount; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }

    public enum Role {
        ROLE_MEMBER,
        ROLE_ACCOUNTANT,
        ROLE_ADMIN,
        ROLE_CHIEF
    }

    public enum KycStatus {
        PENDING,
        VERIFIED,
        REJECTED
    }
}
