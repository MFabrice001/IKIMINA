package rw.ikimina.config;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;
import rw.ikimina.model.*;
import rw.ikimina.repository.*;

import java.time.LocalDateTime;

@Configuration
public class DataInitializer {

    @Bean
    public CommandLineRunner initData(
            UserRepository userRepository,
            ContributionRepository contributionRepository,
            LoanRepository loanRepository,
            LoanRepaymentRepository repaymentRepository,
            PenaltyRepository penaltyRepository,
            AuditLogRepository auditLogRepository,
            PasswordEncoder passwordEncoder) {
        return args -> {
            if (userRepository.count() > 0) {
                return; // Already initialized
            }

            // 1. Create Admin User (IKIMINA Chief / Group President)
            User admin = new User(
                    "Dr. Emmanuel Nshuti",
                    "admin@ikimina.rw",
                    passwordEncoder.encode("password"),
                    "+250788100100",
                    "1198580012345678",
                    User.Role.ROLE_ADMIN,
                    User.KycStatus.VERIFIED
            );
            userRepository.save(admin);

            // 2. Create Accountant User (IKIMINA Treasurer / Umubitsi)
            User accountant = new User(
                    "Chantal Uwimana",
                    "accountant@ikimina.rw",
                    passwordEncoder.encode("password"),
                    "+250788200200",
                    "1199080023456789",
                    User.Role.ROLE_ACCOUNTANT,
                    User.KycStatus.VERIFIED
            );
            userRepository.save(accountant);

            // 3. Create Demo Members (Abanyamuryango)
            User marie = new User(
                    "Marie Claire Uwase",
                    "marie.uwase@ikimina.rw",
                    passwordEncoder.encode("password"),
                    "+250788300300",
                    "1199580034567890",
                    User.Role.ROLE_MEMBER,
                    User.KycStatus.VERIFIED
            );
            marie.setSharesBalance(50000.0); // 10 shares @ 5,000 RWF
            marie.setTotalSharesCount(10);
            marie.setSocialFundBalance(5000.0);
            userRepository.save(marie);

            User jean = new User(
                    "Jean de Dieu Habimana",
                    "jean.habimana@ikimina.rw",
                    passwordEncoder.encode("password"),
                    "+250788400400",
                    "1198880045678901",
                    User.Role.ROLE_MEMBER,
                    User.KycStatus.VERIFIED
            );
            jean.setSharesBalance(75000.0); // 15 shares
            jean.setTotalSharesCount(15);
            jean.setSocialFundBalance(7500.0);
            userRepository.save(jean);

            User solange = new User(
                    "Solange Mukamana",
                    "solange.mukamana@ikimina.rw",
                    passwordEncoder.encode("password"),
                    "+250788500500",
                    "1199280056789012",
                    User.Role.ROLE_MEMBER,
                    User.KycStatus.VERIFIED
            );
            solange.setSharesBalance(100000.0); // 20 shares
            solange.setTotalSharesCount(20);
            solange.setSocialFundBalance(10000.0);
            userRepository.save(solange);

            User patrick = new User(
                    "Patrick Niyonzima",
                    "patrick.niyonzima@ikimina.rw",
                    passwordEncoder.encode("password"),
                    "+250788600600",
                    "1199480067890123",
                    User.Role.ROLE_MEMBER,
                    User.KycStatus.PENDING
            );
            patrick.setSharesBalance(30000.0); // 6 shares
            patrick.setTotalSharesCount(6);
            patrick.setSocialFundBalance(3500.0);
            userRepository.save(patrick);

            // 4. Create Sample Contributions (Umusanzu)
            Contribution c1 = new Contribution(
                    marie, 25000.0, Contribution.ContributionType.SHARES,
                    Contribution.PaymentMethod.MTN_MOMO, "MOMO-882910-MC"
            );
            c1.setStatus(Contribution.VerificationStatus.VERIFIED);
            c1.setVerifiedBy("accountant@ikimina.rw");
            c1.setVerificationNote("Verified Umusanzu share deposit");
            c1.setVerifiedDate(LocalDateTime.now().minusDays(10));
            contributionRepository.save(c1);

            Contribution c2 = new Contribution(
                    marie, 5000.0, Contribution.ContributionType.SOCIAL_FUND,
                    Contribution.PaymentMethod.MTN_MOMO, "MOMO-882911-MC"
            );
            c2.setStatus(Contribution.VerificationStatus.VERIFIED);
            c2.setVerifiedBy("accountant@ikimina.rw");
            c2.setVerifiedDate(LocalDateTime.now().minusDays(10));
            contributionRepository.save(c2);

            Contribution c3 = new Contribution(
                    jean, 50000.0, Contribution.ContributionType.SHARES,
                    Contribution.PaymentMethod.BANK_TRANSFER, "BK-TRF-00912"
            );
            c3.setStatus(Contribution.VerificationStatus.VERIFIED);
            c3.setVerifiedBy("accountant@ikimina.rw");
            c3.setVerifiedDate(LocalDateTime.now().minusDays(5));
            contributionRepository.save(c3);

            Contribution c4 = new Contribution(
                    solange, 15000.0, Contribution.ContributionType.SHARES,
                    Contribution.PaymentMethod.MTN_MOMO, "MOMO-991023-SL"
            );
            c4.setStatus(Contribution.VerificationStatus.PENDING);
            contributionRepository.save(c4);

            Contribution c5 = new Contribution(
                    patrick, 10000.0, Contribution.ContributionType.SHARES,
                    Contribution.PaymentMethod.CASH, "CASH-RCPT-004"
            );
            c5.setStatus(Contribution.VerificationStatus.PENDING);
            contributionRepository.save(c5);

            // 5. Create Sample Loans (Inguzanyo)
            Loan loan1 = new Loan(marie, 100000.0, 6, "Small retail business inventory expansion", "Eric Habimana", "+250788700700");
            loan1.setStatus(Loan.LoanStatus.DISBURSED);
            loan1.setReviewedBy("accountant@ikimina.rw");
            loan1.setReviewNote("Approved based on 3x share collateral cover ratio.");
            loan1.setReviewedDate(LocalDateTime.now().minusDays(15));
            loan1.setDisbursedDate(LocalDateTime.now().minusDays(14));
            loan1.setAmountRepaid(21000.0);
            loanRepository.save(loan1);

            Loan loan2 = new Loan(jean, 200000.0, 12, "Agricultural fertilizer purchase for season B", "Alice Uwamahoro", "+250788800800");
            loan2.setStatus(Loan.LoanStatus.UNDER_REVIEW);
            loanRepository.save(loan2);

            // 6. Sample Repayment
            LoanRepayment r1 = new LoanRepayment(loan1, marie, 10500.0, Contribution.PaymentMethod.MTN_MOMO, "MOMO-REP-5541", "accountant@ikimina.rw");
            r1.setRepaymentDate(LocalDateTime.now().minusDays(7));
            repaymentRepository.save(r1);

            // 7. Seed System Activity & Security Audit Logs
            auditLogRepository.save(new AuditLog(
                    AuditLog.EventType.MEMBER_REGISTRATION,
                    "admin@ikimina.rw",
                    "ROLE_ADMIN",
                    "Registered new cooperative member Marie Claire Uwase with National ID 1199580034567890",
                    "USER-" + marie.getId()
            ));

            auditLogRepository.save(new AuditLog(
                    AuditLog.EventType.KYC_VERIFICATION,
                    "admin@ikimina.rw",
                    "ROLE_ADMIN",
                    "Completed NID cross-check & KYC verification for Marie Claire Uwase - Status: VERIFIED",
                    "KYC-USER-" + marie.getId()
            ));

            auditLogRepository.save(new AuditLog(
                    AuditLog.EventType.CONTRIBUTION_VERIFIED,
                    "accountant@ikimina.rw",
                    "ROLE_ACCOUNTANT",
                    "Verified Umusanzu share deposit of 25,000 RWF (5 shares) from Marie Claire Uwase via MTN MoMo",
                    "CONTRIB-" + c1.getId()
            ));

            auditLogRepository.save(new AuditLog(
                    AuditLog.EventType.LOAN_DISBURSEMENT,
                    "accountant@ikimina.rw",
                    "ROLE_ACCOUNTANT",
                    "Disbursed cooperative loan LOAN-" + loan1.getId() + " of 100,000 RWF to Marie Claire Uwase",
                    "LOAN-" + loan1.getId()
            ));

            auditLogRepository.save(new AuditLog(
                    AuditLog.EventType.LOAN_REPAYMENT,
                    "marie.uwase@ikimina.rw",
                    "ROLE_MEMBER",
                    "Recorded repayment installment of 10,500 RWF for LOAN-" + loan1.getId(),
                    "REPAY-" + r1.getId()
            ));

            System.out.println("=== IKIMINA Digital Cooperative Data Initialized Successfully ===");
        };
    }
}
