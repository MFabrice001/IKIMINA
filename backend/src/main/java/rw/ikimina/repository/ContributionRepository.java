package rw.ikimina.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import rw.ikimina.model.Contribution;
import rw.ikimina.model.User;

import java.util.List;

@Repository
public interface ContributionRepository extends JpaRepository<Contribution, Long> {
    List<Contribution> findByUserOrderByContributionDateDesc(User user);
    List<Contribution> findByStatusOrderByContributionDateDesc(Contribution.VerificationStatus status);
    List<Contribution> findAllByOrderByContributionDateDesc();
}
