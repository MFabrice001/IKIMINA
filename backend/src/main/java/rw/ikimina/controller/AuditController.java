package rw.ikimina.controller;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import rw.ikimina.model.AuditLog;
import rw.ikimina.service.SystemAuditService;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/audit")
@CrossOrigin(origins = "*")
public class AuditController {

    private final SystemAuditService auditService;

    public AuditController(SystemAuditService auditService) {
        this.auditService = auditService;
    }

    @GetMapping("/logs")
    public ResponseEntity<List<AuditLog>> getAuditLogs() {
        return ResponseEntity.ok(auditService.getAllAuditLogs());
    }

    @GetMapping(value = "/export/csv", produces = "text/csv")
    public ResponseEntity<String> exportCsv() {
        String csv = auditService.exportAuditLogsCsv();
        HttpHeaders headers = new HttpHeaders();
        headers.set(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=ikimina_cooperative_audit_trail.csv");
        return ResponseEntity.ok()
                .headers(headers)
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv);
    }

    @GetMapping("/public/health")
    public ResponseEntity<Map<String, Object>> getSandboxHealth() {
        Map<String, Object> status = new HashMap<>();
        status.put("status", "UP");
        status.put("regulatoryProgram", "Rwandan Digital Cooperative System");
        status.put("cooperativeName", "IKIMINA Digital Savings & Loan Cooperative");
        status.put("institutionId", "IKIMINA-RCA-2026-001");
        status.put("complianceAuditEnabled", true);
        return ResponseEntity.ok(status);
    }
}
