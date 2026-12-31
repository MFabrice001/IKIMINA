package rw.ikimina.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rw.ikimina.dto.LoanRequest;
import rw.ikimina.dto.LoanReviewRequest;
import rw.ikimina.dto.PolicyDTO;
import rw.ikimina.model.*;
import rw.ikimina.repository.LoanRepaymentRepository;
import rw.ikimina.repository.LoanRepository;
import rw.ikimina.repository.UserRepository;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class LoanService {

    private final LoanRepository loanRepository;
    private final LoanRepaymentRepository repaymentRepository;
    private final UserRepository userRepository;
    private final AuthService authService;
    private final SystemAuditService auditService;
    private final NotificationDispatchService notificationService;

    public LoanService(
            LoanRepository loanRepository,
            LoanRepaymentRepository repaymentRepository,
            UserRepository userRepository,
            AuthService authService,
            SystemAuditService auditService,
            NotificationDispatchService notificationService) {
        this.loanRepository = loanRepository;
        this.repaymentRepository = repaymentRepository;
        this.userRepository = userRepository;
        this.authService = authService;
        this.auditService = auditService;
        this.notificationService = notificationService;
    }

    public Map<String, Object> calculateLoanEligibility(User user) {
        PolicyDTO policy = auditService.getPolicySettings();
        double sharesBalance = user.getSharesBalance() != null ? user.getSharesBalance() : 0.0;
        double maxMultiple = policy.getMaxLoanMultiple() != null ? policy.getMaxLoanMultiple() : 3.0;
        double maxTotalLoanAllowed = sharesBalance * maxMultiple;

        List<Loan> userLoans = loanRepository.findByUserOrderByAppliedDateDesc(user);

        double existingPendingPrincipal = userLoans.stream()
                .filter(l -> l.getStatus() == Loan.LoanStatus.APPLIED
                        || l.getStatus() == Loan.LoanStatus.UNDER_REVIEW
                        || l.getStatus() == Loan.LoanStatus.APPROVED)
                .mapToDouble(l -> l.getPrincipalAmount() != null ? l.getPrincipalAmount() : 0.0)
                .sum();

        double existingActivePrincipal = userLoans.stream()
                .filter(l -> l.getStatus() == Loan.LoanStatus.DISBURSED)
                .mapToDouble(l -> {
                    double principal = l.getPrincipalAmount() != null ? l.getPrincipalAmount() : 0.0;
                    double repaid = l.getAmountRepaid() != null ? l.getAmountRepaid() : 0.0;
                    return Math.max(0.0, principal - repaid);
                })
                .sum();

        double totalCommitted = existingPendingPrincipal + existingActivePrincipal;
        double remainingAvailable = Math.max(0.0, maxTotalLoanAllowed - totalCommitted);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("sharesBalance", sharesBalance);
        result.put("maxLoanMultiple", maxMultiple);
        result.put("maxTotalLoanAllowed", maxTotalLoanAllowed);
        result.put("existingPendingPrincipal", existingPendingPrincipal);
        result.put("existingActivePrincipal", existingActivePrincipal);
        result.put("totalCommitted", totalCommitted);
        result.put("remainingAvailable", remainingAvailable);
        result.put("canBorrow", remainingAvailable > 0);
        return result;
    }

    public Map<String, Object> getMemberLoanEligibility(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
        return calculateLoanEligibility(user);
    }

    @Transactional
    public Loan applyForLoan(String email, LoanRequest request) {
        if (request.getPrincipalAmount() == null || request.getPrincipalAmount() <= 0) {
            throw new IllegalArgumentException("Loan requested amount must be greater than zero.");
        }
        if (request.getDurationMonths() == null || request.getDurationMonths() < 1) {
            throw new IllegalArgumentException("Loan duration must be at least 1 month.");
        }

        PolicyDTO policy = auditService.getPolicySettings();
        int maxMonths = policy.getMaxDurationMonths() != null ? policy.getMaxDurationMonths() : 12;
        if (request.getDurationMonths() > maxMonths) {
            throw new IllegalArgumentException("Loan duration cannot exceed " + maxMonths + " months.");
        }

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        Map<String, Object> eligibility = calculateLoanEligibility(user);
        double remainingAvailable = (double) eligibility.get("remainingAvailable");
        double maxTotalAllowed = (double) eligibility.get("maxTotalLoanAllowed");
        double totalCommitted = (double) eligibility.get("totalCommitted");

        if (request.getPrincipalAmount() > remainingAvailable) {
            throw new IllegalArgumentException(
                    "Requested amount (" + Math.round(request.getPrincipalAmount()) + " RWF) exceeds your remaining loan limit ("
                            + Math.round(remainingAvailable) + " RWF). Total cap: " + Math.round(maxTotalAllowed)
                            + " RWF; already committed (active + pending loans): " + Math.round(totalCommitted) + " RWF."
            );
        }

        double rate = policy.getInterestRatePercent() != null ? policy.getInterestRatePercent() : 5.0;

        Loan loan = new Loan(
                user,
                request.getPrincipalAmount(),
                request.getDurationMonths(),
                request.getPurpose(),
                request.getGuarantorName(),
                request.getGuarantorPhone()
        );
        loan.setInterestRate(rate);
        loan.setTotalRepayable(request.getPrincipalAmount() * (1 + (rate / 100.0)));
        loan.setMonthlyInstallment(loan.getTotalRepayable() / request.getDurationMonths());
        loan.setDueDate(loan.getAppliedDate().plusMonths(request.getDurationMonths()));

        Loan saved = loanRepository.save(loan);

        authService.logAudit(
                AuditLog.EventType.LOAN_APPLIED,
                email,
                user.getRole().name(),
                "Member applied for cooperative loan LOAN-" + saved.getId() + " of " + request.getPrincipalAmount() + " RWF (" + request.getDurationMonths() + " months)",
                "LOAN-" + saved.getId()
        );

        notificationService.notifyUser(
                user,
                "Loan Application Submitted",
                "Your loan request LOAN-" + saved.getId() + " for " + Math.round(request.getPrincipalAmount()) + " RWF has been submitted for review.",
                "CREDIT",
                "loans",
                "View Loan"
        );
        notificationService.notifyStaff(
                "New Credit Request: LOAN-" + saved.getId(),
                user.getFullName() + " requested " + Math.round(request.getPrincipalAmount()) + " RWF (" + request.getDurationMonths() + " months).",
                "CREDIT",
                "credit-approvals",
                "Review"
        );

        return saved;
    }

    public List<Loan> getMemberLoans(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
        return loanRepository.findByUserOrderByAppliedDateDesc(user);
    }

    public List<LoanRepayment> getMemberRepayments(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
        return repaymentRepository.findByUserOrderByRepaymentDateDesc(user);
    }

    public List<Loan> getAllLoans() {
        return loanRepository.findAllByOrderByAppliedDateDesc();
    }

    public List<Loan> getPendingLoans() {
        return loanRepository.findByStatusInOrderByAppliedDateDesc(
                List.of(Loan.LoanStatus.APPLIED, Loan.LoanStatus.UNDER_REVIEW)
        );
    }

    public List<LoanRepayment> getAllRepayments() {
        return repaymentRepository.findAllByOrderByRepaymentDateDesc();
    }

    @Transactional
    public Loan reviewLoan(Long loanId, String reviewerEmail, LoanReviewRequest request) {
        Loan loan = loanRepository.findById(loanId)
                .orElseThrow(() -> new RuntimeException("Loan not found: " + loanId));

        if (loan.getStatus() == Loan.LoanStatus.REPAID || loan.getStatus() == Loan.LoanStatus.REJECTED) {
            throw new IllegalStateException("Loan LOAN-" + loanId + " is already finalized (" + loan.getStatus() + ").");
        }

        loan.setStatus(request.getStatus());
        loan.setReviewedBy(reviewerEmail);
        loan.setReviewNote(request.getReviewNote());
        loan.setReviewedDate(LocalDateTime.now());

        if (request.getStatus() == Loan.LoanStatus.DISBURSED || request.getStatus() == Loan.LoanStatus.APPROVED) {
            LocalDateTime disbursed = LocalDateTime.now();
            loan.setDisbursedDate(disbursed);
            loan.setDueDate(disbursed.plusMonths(loan.getDurationMonths()));
            authService.logAudit(
                    AuditLog.EventType.LOAN_DISBURSEMENT,
                    reviewerEmail,
                    "ROLE_ACCOUNTANT",
                    "Approved & Disbursed cooperative loan LOAN-" + loanId + " (" + loan.getPrincipalAmount() + " RWF) to " + loan.getUser().getFullName(),
                    "LOAN-" + loanId
            );
            notificationService.notifyUser(
                    loan.getUser(),
                    "Loan Approved & Disbursed",
                    "Your loan LOAN-" + loanId + " for " + Math.round(loan.getPrincipalAmount()) + " RWF has been approved. Deadline: " + loan.getDueDate().toLocalDate() + ".",
                    "CREDIT",
                    "loans",
                    "View Loan"
            );
        } else if (request.getStatus() == Loan.LoanStatus.REJECTED) {
            authService.logAudit(
                    AuditLog.EventType.LOAN_REJECTED,
                    reviewerEmail,
                    "ROLE_ACCOUNTANT",
                    "Rejected cooperative loan LOAN-" + loanId + " (" + loan.getPrincipalAmount() + " RWF) for " + loan.getUser().getFullName(),
                    "LOAN-" + loanId
            );
            notificationService.notifyUser(
                    loan.getUser(),
                    "Loan Application Declined",
                    "Your loan request LOAN-" + loanId + " was declined. Note: " + (request.getReviewNote() != null ? request.getReviewNote() : "See cooperative accountant."),
                    "CREDIT",
                    "loans",
                    "View Details"
            );
        }

        return loanRepository.save(loan);
    }

    @Transactional
    public LoanRepayment submitRepayment(Long loanId, String email, Double amountPaid, Contribution.PaymentMethod paymentMethod, String ref) {
        if (amountPaid == null || amountPaid <= 0) {
            throw new IllegalArgumentException("Repayment amount must be greater than zero.");
        }

        Loan loan = loanRepository.findById(loanId)
                .orElseThrow(() -> new RuntimeException("Loan not found: " + loanId));

        User caller = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        boolean isStaff = caller.getRole() == User.Role.ROLE_ACCOUNTANT
                || caller.getRole() == User.Role.ROLE_ADMIN
                || caller.getRole() == User.Role.ROLE_CHIEF;
        if (!isStaff && !loan.getUser().getId().equals(caller.getId())) {
            throw new SecurityException("Not authorized to submit repayment for this loan.");
        }

        LoanRepayment repayment = new LoanRepayment(loan, loan.getUser(), amountPaid, paymentMethod, ref, email);
        LoanRepayment saved = repaymentRepository.save(repayment);

        loan.setAmountRepaid(loan.getAmountRepaid() + amountPaid);
        if (loan.getAmountRepaid() >= loan.getTotalRepayable()) {
            loan.setStatus(Loan.LoanStatus.REPAID);
        }
        loanRepository.save(loan);

        authService.logAudit(
                AuditLog.EventType.LOAN_REPAYMENT,
                email,
                caller.getRole().name(),
                "Recorded repayment of " + amountPaid + " RWF for loan LOAN-" + loanId,
                "REPAY-" + saved.getId()
        );

        notificationService.notifyUser(
                loan.getUser(),
                "Installment Payment Recorded",
                "Payment of " + Math.round(amountPaid) + " RWF received for LOAN-" + loanId + " (Ref: " + ref + ").",
                "TREASURY",
                "loans",
                "View Loan"
        );

        return saved;
    }

    public List<LoanRepayment> getLoanRepayments(Long loanId, String email) {
        Loan loan = loanRepository.findById(loanId)
                .orElseThrow(() -> new RuntimeException("Loan not found: " + loanId));
        User caller = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        boolean isStaff = caller.getRole() == User.Role.ROLE_ACCOUNTANT
                || caller.getRole() == User.Role.ROLE_ADMIN
                || caller.getRole() == User.Role.ROLE_CHIEF;
        if (!isStaff && !loan.getUser().getId().equals(caller.getId())) {
            throw new SecurityException("Not authorized to view repayments for this loan.");
        }

        return repaymentRepository.findByLoanOrderByRepaymentDateDesc(loan);
    }
}
