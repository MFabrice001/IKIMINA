package rw.ikimina.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import rw.ikimina.dto.AccountantShareRequest;
import rw.ikimina.dto.ContributionRequest;
import rw.ikimina.dto.VerificationRequest;
import rw.ikimina.model.AuditLog;
import rw.ikimina.model.Contribution;
import rw.ikimina.model.User;
import rw.ikimina.repository.ContributionRepository;
import rw.ikimina.repository.UserRepository;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class ContributionService {

    private static final int MAX_PROOF_BASE64_LENGTH = 7_500_000; // ~5MB binary

    private final ContributionRepository contributionRepository;
    private final UserRepository userRepository;
    private final AuthService authService;
    private final SystemAuditService auditService;
    private final NotificationDispatchService notificationService;

    public ContributionService(
            ContributionRepository contributionRepository,
            UserRepository userRepository,
            AuthService authService,
            SystemAuditService auditService,
            NotificationDispatchService notificationService) {
        this.contributionRepository = contributionRepository;
        this.userRepository = userRepository;
        this.authService = authService;
        this.auditService = auditService;
        this.notificationService = notificationService;
    }

    private void validateProof(String proofData) {
        if (proofData != null && proofData.length() > MAX_PROOF_BASE64_LENGTH) {
            throw new IllegalArgumentException("Proof document exceeds the 5 MB limit.");
        }
    }

    @Transactional
    public Contribution submitContribution(String email, ContributionRequest request) {
        if (request.getAmount() == null || request.getAmount() <= 0) {
            throw new IllegalArgumentException("Contribution amount must be greater than zero.");
        }
        validateProof(request.getProofDocumentData());

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));

        Contribution contribution = new Contribution(
                user,
                request.getAmount(),
                request.getType() != null ? request.getType() : Contribution.ContributionType.SHARES,
                request.getPaymentMethod() != null ? request.getPaymentMethod() : Contribution.PaymentMethod.MTN_MOMO,
                request.getTransactionReference()
        );
        contribution.setProofDocumentName(request.getProofDocumentName());
        contribution.setProofDocumentType(request.getProofDocumentType());
        contribution.setProofDocumentData(request.getProofDocumentData());

        Contribution saved = contributionRepository.save(contribution);

        authService.logAudit(
                AuditLog.EventType.CONTRIBUTION_SUBMITTED,
                email,
                user.getRole().name(),
                "Member submitted " + contribution.getType().name() + " contribution of " + request.getAmount() + " RWF via " + contribution.getPaymentMethod().name()
                        + (request.getProofDocumentName() != null ? " (Proof: " + request.getProofDocumentName() + ")" : ""),
                "CONTRIB-" + saved.getId()
        );

        notificationService.notifyStaff(
                "New Deposit Pending Verification",
                user.getFullName() + " submitted " + Math.round(request.getAmount()) + " RWF (Ref: " + request.getTransactionReference() + ").",
                "APPROVAL",
                "manage-shares",
                "Review"
        );

        return saved;
    }

    @Transactional
    public Contribution recordDirectShare(String accountantEmail, AccountantShareRequest request) {
        if (request.getUserId() == null) {
            throw new IllegalArgumentException("Member ID is required.");
        }
        if (request.getAmount() == null || request.getAmount() <= 0) {
            throw new IllegalArgumentException("Share amount must be greater than zero.");
        }
        validateProof(request.getProofDocumentData());

        User member = userRepository.findById(request.getUserId())
                .orElseThrow(() -> new RuntimeException("Member not found: " + request.getUserId()));

        double sharePrice = auditService.getPolicySettings().getSharePriceRwf();
        if (sharePrice <= 0) sharePrice = 5000.0;

        Contribution.ContributionType type = request.getType() != null ? request.getType() : Contribution.ContributionType.SHARES;
        Contribution.PaymentMethod method = request.getPaymentMethod() != null ? request.getPaymentMethod() : Contribution.PaymentMethod.MTN_MOMO;
        String ref = (request.getTransactionReference() != null && !request.getTransactionReference().isBlank())
                ? request.getTransactionReference().trim()
                : "ACC-SH-" + System.currentTimeMillis();

        Contribution contribution = new Contribution(member, request.getAmount(), type, method, ref);
        contribution.setStatus(Contribution.VerificationStatus.VERIFIED);
        contribution.setRecordedBy(accountantEmail);
        contribution.setVerifiedBy(accountantEmail);
        contribution.setVerifiedDate(LocalDateTime.now());
        contribution.setVerificationNote(request.getNote() != null && !request.getNote().isBlank()
                ? request.getNote()
                : "Direct share deposit recorded by accountant");
        contribution.setProofDocumentName(request.getProofDocumentName());
        contribution.setProofDocumentType(request.getProofDocumentType());
        contribution.setProofDocumentData(request.getProofDocumentData());

        if (type == Contribution.ContributionType.SHARES) {
            member.setSharesBalance(member.getSharesBalance() + request.getAmount());
            int newShares = (int) Math.floor(request.getAmount() / sharePrice);
            member.setTotalSharesCount(member.getTotalSharesCount() + newShares);
        } else if (type == Contribution.ContributionType.SOCIAL_FUND) {
            member.setSocialFundBalance(member.getSocialFundBalance() + request.getAmount());
        }
        userRepository.save(member);

        Contribution saved = contributionRepository.save(contribution);

        authService.logAudit(
                AuditLog.EventType.CONTRIBUTION_VERIFIED,
                accountantEmail,
                "ROLE_ACCOUNTANT",
                "Recorded direct " + type.name() + " deposit of " + request.getAmount() + " RWF for " + member.getFullName()
                        + " (Ref: " + ref + ")"
                        + (request.getProofDocumentName() != null ? " [Proof: " + request.getProofDocumentName() + "]" : ""),
                "CONTRIB-" + saved.getId()
        );

        notificationService.notifyUser(
                member,
                "Share Deposit Recorded",
                "A " + type.name().replace("_", " ") + " deposit of " + Math.round(request.getAmount()) + " RWF (Ref: " + ref + ") has been credited to your account.",
                "TREASURY",
                "contributions",
                "View Shares"
        );

        return saved;
    }

    public List<Contribution> getMemberContributions(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
        return contributionRepository.findByUserOrderByContributionDateDesc(user);
    }

    public List<Contribution> getAllContributions() {
        return contributionRepository.findAllByOrderByContributionDateDesc();
    }

    public List<Contribution> getPendingContributions() {
        return contributionRepository.findByStatusOrderByContributionDateDesc(Contribution.VerificationStatus.PENDING);
    }

    @Transactional
    public Contribution verifyContribution(Long id, String verifierEmail, VerificationRequest request) {
        Contribution contribution = contributionRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Contribution not found: " + id));

        if (contribution.getStatus() != Contribution.VerificationStatus.PENDING) {
            throw new IllegalStateException("Contribution CONTRIB-" + id + " has already been processed (" + contribution.getStatus() + ").");
        }

        double sharePrice = auditService.getPolicySettings().getSharePriceRwf();
        if (sharePrice <= 0) sharePrice = 5000.0;

        User user = contribution.getUser();
        contribution.setVerifiedBy(verifierEmail);
        contribution.setVerificationNote(request.getNote());
        contribution.setVerifiedDate(LocalDateTime.now());

        if (request.isApproved()) {
            contribution.setStatus(Contribution.VerificationStatus.VERIFIED);
            if (contribution.getType() == Contribution.ContributionType.SHARES) {
                user.setSharesBalance(user.getSharesBalance() + contribution.getAmount());
                int newShares = (int) Math.floor(contribution.getAmount() / sharePrice);
                user.setTotalSharesCount(user.getTotalSharesCount() + newShares);
            } else if (contribution.getType() == Contribution.ContributionType.SOCIAL_FUND) {
                user.setSocialFundBalance(user.getSocialFundBalance() + contribution.getAmount());
            }
            userRepository.save(user);

            authService.logAudit(
                    AuditLog.EventType.CONTRIBUTION_VERIFIED,
                    verifierEmail,
                    "ROLE_ACCOUNTANT",
                    "Verified contribution CONTRIB-" + id + " (" + contribution.getAmount() + " RWF) for member " + user.getFullName(),
                    "CONTRIB-" + id
            );
            notificationService.notifyUser(
                    user,
                    "Contribution Verified",
                    "Your deposit of " + Math.round(contribution.getAmount()) + " RWF (Ref: " + contribution.getTransactionReference() + ") has been verified.",
                    "TREASURY",
                    "contributions",
                    "View Shares"
            );
        } else {
            contribution.setStatus(Contribution.VerificationStatus.REJECTED);
            authService.logAudit(
                    AuditLog.EventType.CONTRIBUTION_VERIFIED,
                    verifierEmail,
                    "ROLE_ACCOUNTANT",
                    "Rejected contribution CONTRIB-" + id + " (" + contribution.getAmount() + " RWF) for member " + user.getFullName(),
                    "CONTRIB-" + id
            );
            notificationService.notifyUser(
                    user,
                    "Contribution Rejected",
                    "Your deposit of " + Math.round(contribution.getAmount()) + " RWF (Ref: " + contribution.getTransactionReference() + ") was rejected. Please contact the accountant.",
                    "SECURITY",
                    "contributions",
                    "View Shares"
            );
        }

        return contributionRepository.save(contribution);
    }
}
