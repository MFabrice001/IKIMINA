package rw.ikimina.service;

import org.springframework.stereotype.Service;
import rw.ikimina.dto.PolicyDTO;
import rw.ikimina.model.AuditLog;
import rw.ikimina.model.SystemPolicy;
import rw.ikimina.repository.AuditLogRepository;
import rw.ikimina.repository.SystemPolicyRepository;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class SystemAuditService {

    private final AuditLogRepository auditLogRepository;
    private final SystemPolicyRepository policyRepository;

    public SystemAuditService(AuditLogRepository auditLogRepository, SystemPolicyRepository policyRepository) {
        this.auditLogRepository = auditLogRepository;
        this.policyRepository = policyRepository;
    }

    public List<AuditLog> getAllAuditLogs() {
        return auditLogRepository.findAllByOrderByTimestampDesc();
    }

    public PolicyDTO getPolicySettings() {
        SystemPolicy entity = policyRepository.findById(1L).orElseGet(() -> {
            SystemPolicy def = new SystemPolicy();
            def.setId(1L);
            return policyRepository.save(def);
        });
        return toDTO(entity);
    }

    public PolicyDTO updatePolicySettings(PolicyDTO newPolicy, String adminEmail) {
        if (newPolicy.getSharePriceRwf() == null || newPolicy.getSharePriceRwf() <= 0) {
            throw new IllegalArgumentException("Share price must be greater than zero.");
        }
        if (newPolicy.getMaxLoanMultiple() == null || newPolicy.getMaxLoanMultiple() <= 0) {
            throw new IllegalArgumentException("Max loan multiple must be greater than zero.");
        }
        if (newPolicy.getInterestRatePercent() == null || newPolicy.getInterestRatePercent() < 0) {
            throw new IllegalArgumentException("Interest rate cannot be negative.");
        }

        SystemPolicy entity = policyRepository.findById(1L).orElseGet(() -> {
            SystemPolicy p = new SystemPolicy();
            p.setId(1L);
            return p;
        });

        entity.setSharePriceRwf(newPolicy.getSharePriceRwf());
        entity.setMaxLoanMultiple(newPolicy.getMaxLoanMultiple());
        entity.setInterestRatePercent(newPolicy.getInterestRatePercent());
        if (newPolicy.getMaxDurationMonths() != null && newPolicy.getMaxDurationMonths() > 0) {
            entity.setMaxDurationMonths(newPolicy.getMaxDurationMonths());
        }
        if (newPolicy.getDefaultLateFineRwf() != null && newPolicy.getDefaultLateFineRwf() >= 0) {
            entity.setDefaultLateFineRwf(newPolicy.getDefaultLateFineRwf());
        }
        if (newPolicy.getCooperativeCode() != null && !newPolicy.getCooperativeCode().isBlank()) {
            entity.setCooperativeCode(newPolicy.getCooperativeCode().trim());
        }
        entity.setBnrComplianceAuditEnabled(newPolicy.isBnrComplianceAuditEnabled());
        entity.setUpdatedAt(LocalDateTime.now());
        entity.setUpdatedBy(adminEmail);

        SystemPolicy saved = policyRepository.save(entity);

        auditLogRepository.save(new AuditLog(
                AuditLog.EventType.POLICY_UPDATE,
                adminEmail,
                "ROLE_ADMIN",
                "Updated cooperative policy: Share price=" + saved.getSharePriceRwf() + " RWF, maxLoanMultiple=" + saved.getMaxLoanMultiple() + "x, interestRate=" + saved.getInterestRatePercent() + "%",
                "POLICY-CFG"
        ));
        return toDTO(saved);
    }

    private PolicyDTO toDTO(SystemPolicy entity) {
        PolicyDTO dto = new PolicyDTO();
        dto.setSharePriceRwf(entity.getSharePriceRwf());
        dto.setMaxLoanMultiple(entity.getMaxLoanMultiple());
        dto.setInterestRatePercent(entity.getInterestRatePercent());
        dto.setMaxDurationMonths(entity.getMaxDurationMonths());
        dto.setDefaultLateFineRwf(entity.getDefaultLateFineRwf());
        dto.setCooperativeCode(entity.getCooperativeCode());
        dto.setBnrComplianceAuditEnabled(entity.isBnrComplianceAuditEnabled());
        return dto;
    }

    private String sanitizeCsv(String val) {
        if (val == null) return "";
        String cleaned = val.replace("\"", "\"\"");
        if (!cleaned.isEmpty()) {
            char first = cleaned.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                cleaned = "'" + cleaned;
            }
        }
        return "\"" + cleaned + "\"";
    }

    public String exportAuditLogsCsv() {
        StringBuilder csv = new StringBuilder();
        csv.append("ID,TIMESTAMP,EVENT_TYPE,ACTOR_EMAIL,ACTOR_ROLE,ACTION_SUMMARY,ENTITY_REF,REGULATORY_STATUS\n");
        for (AuditLog log : getAllAuditLogs()) {
            csv.append(log.getId()).append(",")
                    .append(log.getTimestamp()).append(",")
                    .append(log.getEventType().name()).append(",")
                    .append(sanitizeCsv(log.getActorEmail())).append(",")
                    .append(sanitizeCsv(log.getActorRole())).append(",")
                    .append(sanitizeCsv(log.getActionSummary())).append(",")
                    .append(sanitizeCsv(log.getEntityReference())).append(",")
                    .append(log.getRegulatoryStatus().name()).append("\n");
        }
        return csv.toString();
    }
}
