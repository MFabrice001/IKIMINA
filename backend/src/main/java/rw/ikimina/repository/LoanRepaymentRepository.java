package rw.ikimina.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import rw.ikimina.model.Loan;
import rw.ikimina.model.LoanRepayment;
import rw.ikimina.model.User;

import java.util.List;

@Repository
public interface LoanRepaymentRepository extends JpaRepository<LoanRepayment, Long> {
    List<LoanRepayment> findByLoanOrderByRepaymentDateDesc(Loan loan);
    List<LoanRepayment> findByUserOrderByRepaymentDateDesc(User user);
    List<LoanRepayment> findAllByOrderByRepaymentDateDesc();
}
