package rw.ikimina.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import rw.ikimina.dto.ContributionRequest;
import rw.ikimina.dto.LoanRequest;
import rw.ikimina.dto.NotificationPreferencesRequest;
import rw.ikimina.model.Contribution;
import rw.ikimina.model.Loan;
import rw.ikimina.model.LoanRepayment;
import rw.ikimina.model.User;
import rw.ikimina.repository.UserRepository;
import rw.ikimina.service.ContributionService;
import rw.ikimina.service.LoanService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/members")
@CrossOrigin(origins = "*")
public class MemberController {

    private final UserRepository userRepository;
    private final ContributionService contributionService;
    private final LoanService loanService;

    public MemberController(UserRepository userRepository, ContributionService contributionService, LoanService loanService) {
        this.userRepository = userRepository;
        this.contributionService = contributionService;
        this.loanService = loanService;
    }

    @GetMapping("/me")
    public ResponseEntity<User> getMyProfile(Authentication authentication) {
        String email = authentication.getName();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
        return ResponseEntity.ok(user);
    }

    @PutMapping("/preferences")
    public ResponseEntity<User> updateNotificationPreferences(
            Authentication authentication,
            @RequestBody NotificationPreferencesRequest req) {
        User user = userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new RuntimeException("User not found"));

        if (req.getPhoneNumber() != null && !req.getPhoneNumber().isBlank()) {
            user.setPhoneNumber(req.getPhoneNumber().trim());
        }
        if (req.getWhatsappNumber() != null) {
            user.setWhatsappNumber(req.getWhatsappNumber().trim());
        }
        if (req.getEmailNotificationsEnabled() != null) {
            user.setEmailNotificationsEnabled(req.getEmailNotificationsEnabled());
        }
        if (req.getWhatsappNotificationsEnabled() != null) {
            user.setWhatsappNotificationsEnabled(req.getWhatsappNotificationsEnabled());
        }
        if (req.getInAppNotificationsEnabled() != null) {
            user.setInAppNotificationsEnabled(req.getInAppNotificationsEnabled());
        }
        return ResponseEntity.ok(userRepository.save(user));
    }

    @GetMapping("/contributions")
    public ResponseEntity<List<Contribution>> getMyContributions(Authentication authentication) {
        return ResponseEntity.ok(contributionService.getMemberContributions(authentication.getName()));
    }

    @PostMapping("/contributions")
    public ResponseEntity<Contribution> submitContribution(Authentication authentication, @RequestBody ContributionRequest request) {
        return ResponseEntity.ok(contributionService.submitContribution(authentication.getName(), request));
    }

    @GetMapping("/loans")
    public ResponseEntity<List<Loan>> getMyLoans(Authentication authentication) {
        return ResponseEntity.ok(loanService.getMemberLoans(authentication.getName()));
    }

    @GetMapping("/loan-eligibility")
    public ResponseEntity<Map<String, Object>> getLoanEligibility(Authentication authentication) {
        return ResponseEntity.ok(loanService.getMemberLoanEligibility(authentication.getName()));
    }

    @GetMapping("/repayments")
    public ResponseEntity<List<LoanRepayment>> getMyRepayments(Authentication authentication) {
        return ResponseEntity.ok(loanService.getMemberRepayments(authentication.getName()));
    }

    @PostMapping("/loans")
    public ResponseEntity<Loan> applyForLoan(Authentication authentication, @RequestBody LoanRequest request) {
        return ResponseEntity.ok(loanService.applyForLoan(authentication.getName(), request));
    }

    @GetMapping("/loans/{loanId}/repayments")
    public ResponseEntity<List<LoanRepayment>> getLoanRepayments(Authentication authentication, @PathVariable Long loanId) {
        return ResponseEntity.ok(loanService.getLoanRepayments(loanId, authentication.getName()));
    }

    @PostMapping("/loans/{loanId}/repayments")
    public ResponseEntity<LoanRepayment> submitRepayment(
            Authentication authentication,
            @PathVariable Long loanId,
            @RequestParam Double amount,
            @RequestParam Contribution.PaymentMethod paymentMethod,
            @RequestParam String reference) {
        return ResponseEntity.ok(loanService.submitRepayment(loanId, authentication.getName(), amount, paymentMethod, reference));
    }
}
