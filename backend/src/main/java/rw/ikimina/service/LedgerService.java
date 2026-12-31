package rw.ikimina.service;

import org.springframework.stereotype.Service;
import rw.ikimina.dto.LedgerSummaryDTO;
import rw.ikimina.model.Contribution;
import rw.ikimina.model.Loan;
import rw.ikimina.model.User;
import rw.ikimina.repository.ContributionRepository;
import rw.ikimina.repository.LoanRepository;
import rw.ikimina.repository.UserRepository;

import java.util.List;

@Service
public class LedgerService {

    private final UserRepository userRepository;
    private final ContributionRepository contributionRepository;
    private final LoanRepository loanRepository;

    public LedgerService(UserRepository userRepository, ContributionRepository contributionRepository, LoanRepository loanRepository) {
        this.userRepository = userRepository;
        this.contributionRepository = contributionRepository;
        this.loanRepository = loanRepository;
    }

    public LedgerSummaryDTO getLedgerSummary() {
        List<User> allUsers = userRepository.findAll();
        List<Contribution> allContributions = contributionRepository.findAll();
        List<Loan> allLoans = loanRepository.findAll();

        double totalShares = allUsers.stream().mapToDouble(User::getSharesBalance).sum();
        double totalSocialFund = allUsers.stream().mapToDouble(User::getSocialFundBalance).sum();

        double activeLoanPrincipal = allLoans.stream()
                .filter(l -> l.getStatus() == Loan.LoanStatus.DISBURSED || l.getStatus() == Loan.LoanStatus.APPROVED)
                .mapToDouble(Loan::getPrincipalAmount)
                .sum();

        double totalRepaid = allLoans.stream()
                .mapToDouble(Loan::getAmountRepaid)
                .sum();

        double netLiquidCash = totalShares + totalSocialFund + totalRepaid - activeLoanPrincipal;

        long pendingContribs = allContributions.stream()
                .filter(c -> c.getStatus() == Contribution.VerificationStatus.PENDING)
                .count();

        long activeLoansCount = allLoans.stream()
                .filter(l -> l.getStatus() == Loan.LoanStatus.DISBURSED || l.getStatus() == Loan.LoanStatus.APPROVED)
                .count();

        LedgerSummaryDTO dto = new LedgerSummaryDTO();
        dto.setTotalSharesEquityRwf(totalShares);
        dto.setTotalSocialFundRwf(totalSocialFund);
        dto.setTotalActiveLoansPrincipalRwf(activeLoanPrincipal);
        dto.setTotalLoansRepaidRwf(totalRepaid);
        dto.setNetLiquidCashPoolRwf(netLiquidCash);
        dto.setTotalMembersCount(allUsers.size());
        dto.setActiveLoansCount((int) activeLoansCount);
        dto.setPendingContributionsCount((int) pendingContribs);

        return dto;
    }

    public List<User> getAllMembers() {
        return userRepository.findAll();
    }
}
