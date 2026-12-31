package rw.ikimina.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import rw.ikimina.model.Loan;
import rw.ikimina.model.User;

import java.util.List;

@Repository
public interface LoanRepository extends JpaRepository<Loan, Long> {
    List<Loan> findByUserOrderByAppliedDateDesc(User user);
    List<Loan> findByStatusOrderByAppliedDateDesc(Loan.LoanStatus status);
    List<Loan> findByStatusInOrderByAppliedDateDesc(List<Loan.LoanStatus> statuses);
    List<Loan> findAllByOrderByAppliedDateDesc();
}
