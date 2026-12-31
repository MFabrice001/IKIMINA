package rw.ikimina.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import rw.ikimina.dto.AiChatResponse;
import rw.ikimina.dto.LedgerSummaryDTO;
import rw.ikimina.dto.PolicyDTO;
import rw.ikimina.model.Contribution;
import rw.ikimina.model.Loan;
import rw.ikimina.model.User;
import rw.ikimina.repository.ContributionRepository;
import rw.ikimina.repository.LoanRepository;
import rw.ikimina.repository.UserRepository;

import java.text.NumberFormat;
import java.util.*;

@Service
public class AiAssistantService {

    @Value("${ai.gemini.api-key:}")
    private String geminiApiKey;

    @Value("${ai.gemini.model:gemini-2.0-flash}")
    private String geminiModel;

    private final UserRepository userRepository;
    private final ContributionRepository contributionRepository;
    private final LoanRepository loanRepository;
    private final LedgerService ledgerService;
    private final SystemAuditService auditService;

    public AiAssistantService(
            UserRepository userRepository,
            ContributionRepository contributionRepository,
            LoanRepository loanRepository,
            LedgerService ledgerService,
            SystemAuditService auditService) {
        this.userRepository = userRepository;
        this.contributionRepository = contributionRepository;
        this.loanRepository = loanRepository;
        this.ledgerService = ledgerService;
        this.auditService = auditService;
    }

    public Map<String, Object> getStatus() {
        Map<String, Object> status = new HashMap<>();
        boolean hasGemini = geminiApiKey != null && !geminiApiKey.isBlank();
        status.put("available", true);
        status.put("provider", hasGemini ? "Gemini (" + geminiModel + ")" : "IKIMINA Ledger AI");
        status.put("externalLlmConnected", hasGemini);
        return status;
    }

    public AiChatResponse chat(String email, String message) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found: " + email));

        boolean isStaff = user.getRole() == User.Role.ROLE_ACCOUNTANT
                || user.getRole() == User.Role.ROLE_ADMIN
                || user.getRole() == User.Role.ROLE_CHIEF;
        String scope = isStaff ? "COOPERATIVE_STAFF" : "PERSONAL_MEMBER";

        String context = buildScopedContext(user, isStaff);

        if (geminiApiKey != null && !geminiApiKey.isBlank()) {
            try {
                String llmReply = callGemini(context, message);
                if (llmReply != null && !llmReply.isBlank()) {
                    return new AiChatResponse(llmReply, "Gemini (" + geminiModel + ")", scope);
                }
            } catch (Exception e) {
                // Fall back gracefully to deterministic ledger engine
            }
        }

        String localReply = generateLedgerReply(user, isStaff, message);
        return new AiChatResponse(localReply, "IKIMINA Ledger AI", scope);
    }

    private String formatRwf(double value) {
        NumberFormat nf = NumberFormat.getNumberInstance(Locale.US);
        nf.setMaximumFractionDigits(0);
        return nf.format(value) + " RWF";
    }

    private String buildScopedContext(User user, boolean isStaff) {
        PolicyDTO policy = auditService.getPolicySettings();
        List<Contribution> myContribs = contributionRepository.findByUserOrderByContributionDateDesc(user);
        List<Loan> myLoans = loanRepository.findByUserOrderByAppliedDateDesc(user);

        StringBuilder sb = new StringBuilder();
        sb.append("You are the IKIMINA Cooperative Financial Assistant. Answer concisely, accurately, and strictly within the user's authorized scope.\n");
        sb.append("User: ").append(user.getFullName()).append(" (").append(user.getRole().name()).append(")\n");
        sb.append("Personal shares: ").append(user.getTotalSharesCount()).append(" shares (").append(formatRwf(user.getSharesBalance())).append(")\n");
        sb.append("Social fund: ").append(formatRwf(user.getSocialFundBalance())).append("\n");
        sb.append("KYC status: ").append(user.getKycStatus().name()).append("\n");
        sb.append("Personal contributions count: ").append(myContribs.size()).append("\n");
        sb.append("Personal loans count: ").append(myLoans.size()).append("\n");
        sb.append("Policy: Share price=").append(formatRwf(policy.getSharePriceRwf()))
                .append(", max loan multiple=").append(policy.getMaxLoanMultiple())
                .append("x, interest rate=").append(policy.getInterestRatePercent()).append("% flat.\n");

        if (isStaff) {
            LedgerSummaryDTO summary = ledgerService.getLedgerSummary();
            long pendingLoans = loanRepository.findByStatusInOrderByAppliedDateDesc(
                    List.of(Loan.LoanStatus.APPLIED, Loan.LoanStatus.UNDER_REVIEW)).size();
            sb.append("Cooperative summary: members=").append(summary.getTotalMembersCount())
                    .append(", totalSharesEquity=").append(formatRwf(summary.getTotalSharesEquityRwf()))
                    .append(", activeLoansPrincipal=").append(formatRwf(summary.getTotalActiveLoansPrincipalRwf()))
                    .append(", netLiquidCash=").append(formatRwf(summary.getNetLiquidCashPoolRwf()))
                    .append(", pendingContributions=").append(summary.getPendingContributionsCount())
                    .append(", pendingLoans=").append(pendingLoans).append(".\n");
        } else {
            sb.append("PRIVACY RULE: Never reveal balances or personal information about other members.\n");
        }
        return sb.toString();
    }

    @SuppressWarnings("unchecked")
    private String callGemini(String systemContext, String userMessage) {
        String url = "https://generativelanguage.googleapis.com/v1beta/models/" + geminiModel + ":generateContent?key=" + geminiApiKey;
        RestTemplate restTemplate = new RestTemplate();

        Map<String, Object> body = new HashMap<>();
        body.put("systemInstruction", Map.of("parts", List.of(Map.of("text", systemContext))));
        body.put("contents", List.of(Map.of("parts", List.of(Map.of("text", userMessage)))));

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(body, headers);

        ResponseEntity<Map> resp = restTemplate.exchange(url, HttpMethod.POST, entity, Map.class);
        if (resp.getStatusCode().is2xxSuccessful() && resp.getBody() != null) {
            List<Map<String, Object>> candidates = (List<Map<String, Object>>) resp.getBody().get("candidates");
            if (candidates != null && !candidates.isEmpty()) {
                Map<String, Object> content = (Map<String, Object>) candidates.get(0).get("content");
                if (content != null) {
                    List<Map<String, Object>> parts = (List<Map<String, Object>>) content.get("parts");
                    if (parts != null && !parts.isEmpty()) {
                        return String.valueOf(parts.get(0).get("text"));
                    }
                }
            }
        }
        return null;
    }

    private String generateLedgerReply(User user, boolean isStaff, String rawQuery) {
        String q = rawQuery == null ? "" : rawQuery.toLowerCase(Locale.ROOT).trim();
        PolicyDTO policy = auditService.getPolicySettings();
        double maxLoan = user.getSharesBalance() * (policy.getMaxLoanMultiple() != null ? policy.getMaxLoanMultiple() : 3.0);

        if (!isStaff && (q.contains("other member") || q.contains("all members") || q.contains("someone else")
                || q.contains("everyone") || q.contains("balance of") && !q.contains("my"))) {
            return "Security Restriction: As a Member account, I can only access records for your own account (" + user.getFullName() + "). I cannot disclose balances or details of other cooperative members.";
        }

        if (q.contains("pending") || q.contains("approval") || q.contains("queue")) {
            if (isStaff) {
                LedgerSummaryDTO summary = ledgerService.getLedgerSummary();
                long pendingLoans = loanRepository.findByStatusInOrderByAppliedDateDesc(
                        List.of(Loan.LoanStatus.APPLIED, Loan.LoanStatus.UNDER_REVIEW)).size();
                return "Pending Queue Summary:\n"
                        + "• Pending share/deposit verifications: " + summary.getPendingContributionsCount() + "\n"
                        + "• Pending credit requests: " + pendingLoans + "\n"
                        + "Open Credit Approvals or Manage Shares to review and post decisions.";
            }
            List<Loan> myPending = loanRepository.findByUserOrderByAppliedDateDesc(user).stream()
                    .filter(l -> l.getStatus() == Loan.LoanStatus.APPLIED || l.getStatus() == Loan.LoanStatus.UNDER_REVIEW)
                    .toList();
            return "You currently have " + myPending.size() + " pending credit request(s) under review.";
        }

        if (isStaff && (q.contains("liquid") || q.contains("pool") || q.contains("cooperative") || q.contains("summary") || q.contains("treasury") || q.contains("total"))) {
            LedgerSummaryDTO s = ledgerService.getLedgerSummary();
            return "Cooperative Treasury Snapshot:\n"
                    + "• Total members: " + s.getTotalMembersCount() + "\n"
                    + "• Total shares equity: " + formatRwf(s.getTotalSharesEquityRwf()) + "\n"
                    + "• Social welfare fund: " + formatRwf(s.getTotalSocialFundRwf()) + "\n"
                    + "• Active loan principal: " + formatRwf(s.getTotalActiveLoansPrincipalRwf()) + " (" + s.getActiveLoansCount() + " loans)\n"
                    + "• Total repaid: " + formatRwf(s.getTotalLoansRepaidRwf()) + "\n"
                    + "• Net liquid cash pool: " + formatRwf(s.getNetLiquidCashPoolRwf());
        }

        if (q.contains("share") || q.contains("balance") || q.contains("equity") || q.contains("holding")) {
            return "Your Share Account (" + user.getFullName() + "):\n"
                    + "• Total shares held: " + user.getTotalSharesCount() + " shares\n"
                    + "• Share balance: " + formatRwf(user.getSharesBalance()) + "\n"
                    + "• Unit share price: " + formatRwf(policy.getSharePriceRwf()) + "\n"
                    + "• KYC status: " + user.getKycStatus().name();
        }

        if (q.contains("social") || q.contains("welfare") || q.contains("emergency") || q.contains("fund")) {
            return "Your Social Welfare Fund balance is " + formatRwf(user.getSocialFundBalance())
                    + ". This covers emergency medical support and bereavement assistance under cooperative bylaws.";
        }

        if (q.contains("loan") || q.contains("credit") || q.contains("borrow") || q.contains("eligib")) {
            List<Loan> myLoans = loanRepository.findByUserOrderByAppliedDateDesc(user);
            double outstanding = myLoans.stream()
                    .filter(l -> l.getStatus() == Loan.LoanStatus.DISBURSED || l.getStatus() == Loan.LoanStatus.APPROVED)
                    .mapToDouble(l -> Math.max(0, l.getTotalRepayable() - l.getAmountRepaid()))
                    .sum();
            return "Credit Eligibility (" + user.getFullName() + "):\n"
                    + "• Max loan capacity (" + policy.getMaxLoanMultiple() + "x shares): " + formatRwf(maxLoan) + "\n"
                    + "• Cooperative flat interest rate: " + policy.getInterestRatePercent() + "%\n"
                    + "• Max tenure: " + policy.getMaxDurationMonths() + " months\n"
                    + "• Current outstanding balance: " + formatRwf(outstanding);
        }

        if (q.contains("reconcil") || q.contains("statement") || q.contains("momo") || q.contains("bank")) {
            return "To compare system transactions with a Bank or MoMo statement:\n"
                    + "1. Open the Reconciliation tab in the sidebar.\n"
                    + "2. Upload your exported CSV statement (MTN MoMo, Airtel Money, or bank).\n"
                    + "3. Review matched rows, amount mismatches, and unmatched items on either side.\n"
                    + "4. Export the discrepancy report as CSV for audit filing.";
        }

        if (q.contains("policy") || q.contains("rule") || q.contains("rate") || q.contains("fine")) {
            return "Current Cooperative Policy (" + policy.getCooperativeCode() + "):\n"
                    + "• Unit share price: " + formatRwf(policy.getSharePriceRwf()) + "\n"
                    + "• Max borrowing multiple: " + policy.getMaxLoanMultiple() + "x share equity\n"
                    + "• Loan interest rate: " + policy.getInterestRatePercent() + "% flat\n"
                    + "• Late payment fine: " + formatRwf(policy.getDefaultLateFineRwf());
        }

        return "Hello " + user.getFullName() + ". I can answer questions about your share balance (" + formatRwf(user.getSharesBalance())
                + "), social fund (" + formatRwf(user.getSocialFundBalance())
                + "), credit eligibility (up to " + formatRwf(maxLoan) + "), cooperative policy"
                + (isStaff ? ", treasury cash pool, pending approvals, and statement reconciliation." : ".");
    }
}

