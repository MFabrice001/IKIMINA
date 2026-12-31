package rw.ikimina.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import rw.ikimina.dto.AccountantShareRequest;
import rw.ikimina.dto.LedgerSummaryDTO;
import rw.ikimina.dto.LoanReviewRequest;
import rw.ikimina.dto.PolicyDTO;
import rw.ikimina.dto.VerificationRequest;
import rw.ikimina.model.Contribution;
import rw.ikimina.model.Loan;
import rw.ikimina.model.LoanRepayment;
import rw.ikimina.model.User;
import rw.ikimina.service.ContributionService;
import rw.ikimina.service.LedgerService;
import rw.ikimina.service.LoanService;
import rw.ikimina.service.SystemAuditService;

import java.util.List;

@RestController
@RequestMapping("/api/accountant")
@CrossOrigin(origins = "*")
public class AccountantController {

    private final ContributionService contributionService;
    private final LoanService loanService;
    private final LedgerService ledgerService;
    private final SystemAuditService auditService;

    public AccountantController(
            ContributionService contributionService,
            LoanService loanService,
            LedgerService ledgerService,
            SystemAuditService auditService) {
        this.contributionService = contributionService;
        this.loanService = loanService;
        this.ledgerService = ledgerService;
        this.auditService = auditService;
    }

    @GetMapping("/summary")
    public ResponseEntity<LedgerSummaryDTO> getLedgerSummary() {
        return ResponseEntity.ok(ledgerService.getLedgerSummary());
    }

    @GetMapping("/policy")
    public ResponseEntity<PolicyDTO> getPolicySettings() {
        return ResponseEntity.ok(auditService.getPolicySettings());
    }

    @GetMapping("/contributions")
    public ResponseEntity<List<Contribution>> getAllContributions() {
        return ResponseEntity.ok(contributionService.getAllContributions());
    }

    @GetMapping("/contributions/pending")
    public ResponseEntity<List<Contribution>> getPendingContributions() {
        return ResponseEntity.ok(contributionService.getPendingContributions());
    }

    @PostMapping("/shares")
    public ResponseEntity<Contribution> recordDirectShare(
            Authentication authentication,
            @RequestBody AccountantShareRequest request) {
        return ResponseEntity.ok(contributionService.recordDirectShare(authentication.getName(), request));
    }

    @PostMapping("/contributions/{id}/verify")
    public ResponseEntity<Contribution> verifyContribution(
            Authentication authentication,
            @PathVariable Long id,
            @RequestBody VerificationRequest request) {
        return ResponseEntity.ok(contributionService.verifyContribution(id, authentication.getName(), request));
    }

    @GetMapping("/loans")
    public ResponseEntity<List<Loan>> getAllLoans() {
        return ResponseEntity.ok(loanService.getAllLoans());
    }

    @GetMapping("/loans/pending")
    public ResponseEntity<List<Loan>> getPendingLoans() {
        return ResponseEntity.ok(loanService.getPendingLoans());
    }

    @GetMapping("/repayments")
    public ResponseEntity<List<LoanRepayment>> getAllRepayments() {
        return ResponseEntity.ok(loanService.getAllRepayments());
    }

    @PostMapping("/loans/{id}/review")
    public ResponseEntity<Loan> reviewLoan(
            Authentication authentication,
            @PathVariable Long id,
            @RequestBody LoanReviewRequest request) {
        return ResponseEntity.ok(loanService.reviewLoan(id, authentication.getName(), request));
    }

    @GetMapping("/members")
    public ResponseEntity<List<User>> getAllMembers() {
        return ResponseEntity.ok(ledgerService.getAllMembers());
    }
}
