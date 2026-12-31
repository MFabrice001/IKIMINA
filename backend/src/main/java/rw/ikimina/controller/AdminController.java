package rw.ikimina.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import rw.ikimina.dto.CreateMemberRequest;
import rw.ikimina.dto.PolicyDTO;
import rw.ikimina.model.AuditLog;
import rw.ikimina.model.Contribution;
import rw.ikimina.model.Loan;
import rw.ikimina.model.LoanRepayment;
import rw.ikimina.model.User;
import rw.ikimina.repository.UserRepository;
import rw.ikimina.service.AuthService;
import rw.ikimina.service.ContributionService;
import rw.ikimina.service.LoanService;
import rw.ikimina.service.SystemAuditService;

import java.util.List;
import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@CrossOrigin(origins = "*")
public class AdminController {

    private final UserRepository userRepository;
    private final SystemAuditService sandboxService;
    private final AuthService authService;
    private final ContributionService contributionService;
    private final LoanService loanService;
    private final PasswordEncoder passwordEncoder;

    public AdminController(
            UserRepository userRepository,
            SystemAuditService sandboxService,
            AuthService authService,
            ContributionService contributionService,
            LoanService loanService,
            PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.sandboxService = sandboxService;
        this.authService = authService;
        this.contributionService = contributionService;
        this.loanService = loanService;
        this.passwordEncoder = passwordEncoder;
    }

    @GetMapping("/members")
    public ResponseEntity<List<User>> getAllMembers() {
        return ResponseEntity.ok(userRepository.findAll());
    }

    @PostMapping("/members")
    public ResponseEntity<?> createMember(@RequestBody CreateMemberRequest request, Authentication authentication) {
        if (request.getFullName() == null || request.getFullName().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Full name is required."));
        }
        if (request.getEmail() == null || request.getEmail().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Email address is required."));
        }
        if (request.getPhoneNumber() == null || request.getPhoneNumber().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Phone number is required."));
        }
        String normalizedEmail = request.getEmail().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmail(normalizedEmail)) {
            return ResponseEntity.badRequest().body(Map.of("message", "A member with this email already exists."));
        }

        User.Role role = parseRole(request.getRole());
        String nationalId = (request.getNationalId() != null && !request.getNationalId().isBlank())
                ? request.getNationalId().trim()
                : "1199" + String.format("%012d", System.currentTimeMillis() % 1_000_000_000_000L);
        String rawPassword = (request.getPassword() != null && !request.getPassword().isBlank())
                ? request.getPassword()
                : "password";

        User user = new User(
                request.getFullName().trim(),
                normalizedEmail,
                passwordEncoder.encode(rawPassword),
                request.getPhoneNumber().trim(),
                nationalId,
                role,
                User.KycStatus.PENDING
        );

        int initShares = request.getInitialSharesCount() != null && request.getInitialSharesCount() > 0
                ? request.getInitialSharesCount()
                : 0;
        if (initShares > 0) {
            double sharePrice = sandboxService.getPolicySettings().getSharePriceRwf();
            user.setTotalSharesCount(initShares);
            user.setSharesBalance(initShares * sharePrice);
        }

        User saved = userRepository.save(user);

        authService.logAudit(
                AuditLog.EventType.MEMBER_REGISTRATION,
                authentication.getName(),
                "ROLE_ADMIN",
                "Registered new user " + saved.getFullName() + " (" + saved.getEmail() + ") with role " + role.name(),
                "USER-" + saved.getId()
        );

        return ResponseEntity.ok(saved);
    }

    @PutMapping("/members/{id}/role")
    public ResponseEntity<User> updateMemberRole(
            @PathVariable Long id,
            @RequestParam String role,
            Authentication authentication) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found: " + id));
        User.Role newRole = parseRole(role);
        user.setRole(newRole);
        User saved = userRepository.save(user);

        authService.logAudit(
                AuditLog.EventType.ROLE_UPDATED,
                authentication.getName(),
                "ROLE_ADMIN",
                "Updated role of " + user.getFullName() + " to " + newRole.name(),
                "USER-" + id
        );
        return ResponseEntity.ok(saved);
    }

    @PostMapping("/members/{id}/status")
    public ResponseEntity<User> toggleMemberStatus(
            @PathVariable Long id,
            @RequestParam boolean active,
            Authentication authentication) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found: " + id));
        user.setActive(active);
        User saved = userRepository.save(user);
        authService.logAudit(
                AuditLog.EventType.ROLE_UPDATED,
                authentication.getName(),
                "ROLE_ADMIN",
                (active ? "Activated" : "Suspended") + " member account " + user.getFullName(),
                "USER-" + id
        );
        return ResponseEntity.ok(saved);
    }

    @PostMapping("/members/{id}/kyc")
    public ResponseEntity<User> updateMemberKyc(@PathVariable Long id, @RequestParam User.KycStatus kycStatus, Authentication authentication) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found: " + id));

        user.setKycStatus(kycStatus);
        User saved = userRepository.save(user);

        authService.logAudit(
                AuditLog.EventType.KYC_VERIFICATION,
                authentication.getName(),
                "ROLE_ADMIN",
                "Admin updated KYC verification status of member " + user.getFullName() + " (NID: " + user.getNationalId() + ") to " + kycStatus.name(),
                "KYC-USER-" + id
        );

        return ResponseEntity.ok(saved);
    }

    @GetMapping("/contributions")
    public ResponseEntity<List<Contribution>> getAllContributions() {
        return ResponseEntity.ok(contributionService.getAllContributions());
    }

    @GetMapping("/loans")
    public ResponseEntity<List<Loan>> getAllLoans() {
        return ResponseEntity.ok(loanService.getAllLoans());
    }

    @GetMapping("/repayments")
    public ResponseEntity<List<LoanRepayment>> getAllRepayments() {
        return ResponseEntity.ok(loanService.getAllRepayments());
    }

    @GetMapping("/policy")
    public ResponseEntity<PolicyDTO> getPolicySettings() {
        return ResponseEntity.ok(sandboxService.getPolicySettings());
    }

    @PutMapping("/policy")
    public ResponseEntity<PolicyDTO> updatePolicySettings(@RequestBody PolicyDTO policy, Authentication authentication) {
        return ResponseEntity.ok(sandboxService.updatePolicySettings(policy, authentication.getName()));
    }

    private User.Role parseRole(String raw) {
        if (raw == null || raw.isBlank()) return User.Role.ROLE_MEMBER;
        String normalized = raw.trim().toUpperCase(Locale.ROOT);
        if (!normalized.startsWith("ROLE_")) {
            normalized = "ROLE_" + normalized;
        }
        return switch (normalized) {
            case "ROLE_ACCOUNTANT" -> User.Role.ROLE_ACCOUNTANT;
            case "ROLE_ADMIN" -> User.Role.ROLE_ADMIN;
            case "ROLE_CHIEF" -> User.Role.ROLE_CHIEF;
            default -> User.Role.ROLE_MEMBER;
        };
    }
}
