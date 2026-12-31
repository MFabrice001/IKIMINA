package rw.ikimina.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "system_audit_logs")
public class AuditLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private LocalDateTime timestamp = LocalDateTime.now();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private EventType eventType;

    @Column(nullable = false)
    private String actorEmail;

    @Column(nullable = false)
    private String actorRole;

    @Column(nullable = false, length = 1000)
    private String actionSummary;

    private String entityReference;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private RegulatoryStatus regulatoryStatus = RegulatoryStatus.COMPLIANT;

    public AuditLog() {}

    public AuditLog(EventType eventType, String actorEmail, String actorRole, String actionSummary, String entityReference) {
        this.eventType = eventType;
        this.actorEmail = actorEmail;
        this.actorRole = actorRole;
        this.actionSummary = actionSummary;
        this.entityReference = entityReference;
        this.timestamp = LocalDateTime.now();
        this.regulatoryStatus = RegulatoryStatus.COMPLIANT;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public LocalDateTime getTimestamp() { return timestamp; }
    public void setTimestamp(LocalDateTime timestamp) { this.timestamp = timestamp; }

    public EventType getEventType() { return eventType; }
    public void setEventType(EventType eventType) { this.eventType = eventType; }

    public String getActorEmail() { return actorEmail; }
    public void setActorEmail(String actorEmail) { this.actorEmail = actorEmail; }

    public String getActorRole() { return actorRole; }
    public void setActorRole(String actorRole) { this.actorRole = actorRole; }

    public String getActionSummary() { return actionSummary; }
    public void setActionSummary(String actionSummary) { this.actionSummary = actionSummary; }

    public String getEntityReference() { return entityReference; }
    public void setEntityReference(String entityReference) { this.entityReference = entityReference; }

    public RegulatoryStatus getRegulatoryStatus() { return regulatoryStatus; }
    public void setRegulatoryStatus(RegulatoryStatus regulatoryStatus) { this.regulatoryStatus = regulatoryStatus; }

    public enum EventType {
        KYC_VERIFICATION,
        CONTRIBUTION_SUBMITTED,
        CONTRIBUTION_VERIFIED,
        LOAN_APPLIED,
        LOAN_DISBURSEMENT,
        LOAN_REJECTED,
        LOAN_REPAYMENT,
        POLICY_UPDATE,
        MEMBER_REGISTRATION,
        ROLE_UPDATED,
        RECONCILIATION_COMPLETED
    }

    public enum RegulatoryStatus {
        COMPLIANT,
        FLAGGED,
        PENDING_REVIEW
    }
}
