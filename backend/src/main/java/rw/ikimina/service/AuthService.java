package rw.ikimina.service;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import rw.ikimina.dto.AuthRequest;
import rw.ikimina.dto.AuthResponse;
import rw.ikimina.model.AuditLog;
import rw.ikimina.model.User;
import rw.ikimina.repository.AuditLogRepository;
import rw.ikimina.repository.UserRepository;
import rw.ikimina.security.JwtUtil;

import java.util.List;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final AuditLogRepository auditLogRepository;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtUtil jwtUtil, AuditLogRepository auditLogRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.auditLogRepository = auditLogRepository;
    }

    public AuthResponse authenticate(AuthRequest request) {
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new RuntimeException("Invalid credentials"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new RuntimeException("Invalid credentials");
        }

        String token = jwtUtil.generateToken(user);
        return new AuthResponse(token, user, "Authentication successful");
    }

    public List<User> getDemoUsers() {
        return userRepository.findAll();
    }

    public AuthResponse demoLogin(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Demo user not found: " + email));

        String token = jwtUtil.generateToken(user);
        return new AuthResponse(token, user, "Switched demo role to " + user.getRole().name());
    }

    public void logAudit(AuditLog.EventType eventType, String email, String role, String summary, String ref) {
        auditLogRepository.save(new AuditLog(eventType, email, role, summary, ref));
    }
}
