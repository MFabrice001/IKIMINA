package rw.ikimina.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "penalties")
public class Penalty {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private Double amount;

    @Column(nullable = false)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PenaltyStatus status = PenaltyStatus.UNPAID;

    @Column(nullable = false)
    private LocalDateTime issuedDate = LocalDateTime.now();

    private LocalDateTime paidDate;

    public Penalty() {}

    public Penalty(User user, Double amount, String reason) {
        this.user = user;
        this.amount = amount;
        this.reason = reason;
        this.status = PenaltyStatus.UNPAID;
        this.issuedDate = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }

    public Double getAmount() { return amount; }
    public void setAmount(Double amount) { this.amount = amount; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public PenaltyStatus getStatus() { return status; }
    public void setStatus(PenaltyStatus status) { this.status = status; }

    public LocalDateTime getIssuedDate() { return issuedDate; }
    public void setIssuedDate(LocalDateTime issuedDate) { this.issuedDate = issuedDate; }

    public LocalDateTime getPaidDate() { return paidDate; }
    public void setPaidDate(LocalDateTime paidDate) { this.paidDate = paidDate; }

    public enum PenaltyStatus {
        UNPAID,
        PAID,
        WAIVED
    }
}
