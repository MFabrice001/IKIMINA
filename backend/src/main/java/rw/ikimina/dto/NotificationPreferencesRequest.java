package rw.ikimina.dto;

public class NotificationPreferencesRequest {
    private String phoneNumber;
    private String whatsappNumber;
    private Boolean emailNotificationsEnabled;
    private Boolean whatsappNotificationsEnabled;
    private Boolean inAppNotificationsEnabled;

    public NotificationPreferencesRequest() {}

    public String getPhoneNumber() { return phoneNumber; }
    public void setPhoneNumber(String phoneNumber) { this.phoneNumber = phoneNumber; }

    public String getWhatsappNumber() { return whatsappNumber; }
    public void setWhatsappNumber(String whatsappNumber) { this.whatsappNumber = whatsappNumber; }

    public Boolean getEmailNotificationsEnabled() { return emailNotificationsEnabled; }
    public void setEmailNotificationsEnabled(Boolean emailNotificationsEnabled) { this.emailNotificationsEnabled = emailNotificationsEnabled; }

    public Boolean getWhatsappNotificationsEnabled() { return whatsappNotificationsEnabled; }
    public void setWhatsappNotificationsEnabled(Boolean whatsappNotificationsEnabled) { this.whatsappNotificationsEnabled = whatsappNotificationsEnabled; }

    public Boolean getInAppNotificationsEnabled() { return inAppNotificationsEnabled; }
    public void setInAppNotificationsEnabled(Boolean inAppNotificationsEnabled) { this.inAppNotificationsEnabled = inAppNotificationsEnabled; }
}

