package rw.ikimina.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import rw.ikimina.model.Penalty;
import rw.ikimina.model.User;

import java.util.List;

@Repository
public interface PenaltyRepository extends JpaRepository<Penalty, Long> {
    List<Penalty> findByUserOrderByIssuedDateDesc(User user);
    List<Penalty> findByStatusOrderByIssuedDateDesc(Penalty.PenaltyStatus status);
    List<Penalty> findAllByOrderByIssuedDateDesc();
}
