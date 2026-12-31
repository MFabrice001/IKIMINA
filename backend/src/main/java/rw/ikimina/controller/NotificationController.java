package rw.ikimina.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import rw.ikimina.model.User;
import rw.ikimina.repository.UserRepository;
import rw.ikimina.service.NotificationDispatchService;

import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@CrossOrigin(origins = "*")
public class NotificationController {

    private final NotificationDispatchService dispatchService;
    private final UserRepository userRepository;

    public NotificationController(NotificationDispatchService dispatchService, UserRepository userRepository) {
        this.dispatchService = dispatchService;
        this.userRepository = userRepository;
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getStatus() {
        return ResponseEntity.ok(dispatchService.getChannelStatus());
    }

    @PostMapping("/test")
    public ResponseEntity<Map<String, Object>> sendTestNotification(Authentication authentication) {
        User user = userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new RuntimeException("User not found"));

        Map<String, Object> result = dispatchService.notifyUser(
                user,
                "Real-Time Notification Test",
                "Hello " + user.getFullName() + ", your WebSocket real-time alerts are active for " + user.getEmail() + " and WhatsApp " + user.getWhatsappNumber() + ".",
                "SYSTEM",
                "notifications",
                "View"
        );
        return ResponseEntity.ok(result);
    }
}

