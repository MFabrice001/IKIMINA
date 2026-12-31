package rw.ikimina.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import rw.ikimina.model.SystemPolicy;

@Repository
public interface SystemPolicyRepository extends JpaRepository<SystemPolicy, Long> {
}

