package rw.ikimina.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import rw.ikimina.model.User;
import rw.ikimina.repository.UserRepository;
import rw.ikimina.websocket.NotificationWebSocketHandler;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class NotificationDispatchService {

    private final NotificationWebSocketHandler wsHandler;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${spring.mail.host:}")
    private String mailHost;

    @Value("${spring.mail.username:noreply@ikimina.rw}")
    private String mailFrom;

    @Value("${notification.email.to:realfabrice20@gmail.com}")
    private String notificationEmailTo;

    @Value("${notification.whatsapp.to:0788205421}")
    private String notificationWhatsappTo;

    @Value("${whatsapp.api.url:}")
    private String whatsappApiUrl;

    @Value("${whatsapp.api.token:}")
    private String whatsappApiToken;

    public NotificationDispatchService(NotificationWebSocketHandler wsHandler, UserRepository userRepository) {
        this.wsHandler = wsHandler;
        this.userRepository = userRepository;
    }

    public Map<String, Object> getChannelStatus() {
        Map<String, Object> status = new HashMap<>();
        status.put("websocketActive", true);
        status.put("websocketEndpoint", "/ws/notifications");
        status.put("connectedClients", wsHandler.getActiveSessionCount());
        status.put("emailConfigured", mailSender != null && mailHost != null && !mailHost.isBlank());
        status.put("whatsappConfigured", whatsappApiUrl != null && !whatsappApiUrl.isBlank() && whatsappApiToken != null && !whatsappApiToken.isBlank());
        return status;
    }

    public Map<String, Object> notifyUser(User user, String title, String message, String category, String actionTab, String actionLabel) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("id", "ws-" + UUID.randomUUID().toString().substring(0, 8));
        payload.put("type", "NOTIFICATION");
        payload.put("title", title);
        payload.put("message", message);
        payload.put("category", category);
        payload.put("date", LocalDateTime.now().toString());
        payload.put("actionTab", actionTab);
        payload.put("actionLabel", actionLabel);
        payload.put("recipientEmail", user.getEmail());
        payload.put("recipientWhatsapp", user.getWhatsappNumber());

        // 1. WebSocket real-time push
        if (user.isInAppNotificationsEnabled()) {
            try {
                wsHandler.sendToUser(user.getEmail(), objectMapper.writeValueAsString(payload));
                payload.put("websocketStatus", "DELIVERED");
            } catch (Exception e) {
                payload.put("websocketStatus", "ERROR");
            }
        } else {
            payload.put("websocketStatus", "DISABLED_BY_USER");
        }

        // 2. Email dispatch
        payload.put("emailStatus", sendEmail(user, title, message));

        // 3. WhatsApp dispatch
        payload.put("whatsappStatus", sendWhatsapp(user, title, message));

        return payload;
    }

    public void notifyStaff(String title, String message, String category, String actionTab, String actionLabel) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("id", "ws-" + UUID.randomUUID().toString().substring(0, 8));
        payload.put("type", "NOTIFICATION");
        payload.put("title", title);
        payload.put("message", message);
        payload.put("category", category);
        payload.put("date", LocalDateTime.now().toString());
        payload.put("actionTab", actionTab);
        payload.put("actionLabel", actionLabel);

        try {
            wsHandler.sendToRoles(
                    Set.of("ROLE_ACCOUNTANT", "ROLE_ADMIN", "ROLE_CHIEF"),
                    objectMapper.writeValueAsString(payload)
            );
        } catch (Exception ignored) {
        }

        // Attempt email & WhatsApp for opted-in staff accounts
        List<User> staffUsers = userRepository.findAll().stream()
                .filter(u -> u.getRole() == User.Role.ROLE_ACCOUNTANT
                        || u.getRole() == User.Role.ROLE_ADMIN
                        || u.getRole() == User.Role.ROLE_CHIEF)
                .toList();
        for (User staff : staffUsers) {
            sendEmail(staff, title, message);
            sendWhatsapp(staff, title, message);
        }
    }

    private String sendEmail(User user, String title, String message) {
        if (!user.isEmailNotificationsEnabled()) return "DISABLED_BY_USER";
        if (mailSender == null || mailHost == null || mailHost.isBlank()) {
            return "NOT_CONFIGURED";
        }
        try {
            SimpleMailMessage mail = new SimpleMailMessage();
            mail.setFrom(mailFrom);
            mail.setTo(notificationEmailTo == null || notificationEmailTo.isBlank() ? user.getEmail() : notificationEmailTo);
            mail.setSubject("[IKIMINA] " + title);
            mail.setText(message + "\n\n— IKIMINA Cooperative Banking");
            mailSender.send(mail);
            return "SENT";
        } catch (Exception e) {
            return "FAILED";
        }
    }

    private String sendWhatsapp(User user, String title, String message) {
        if (!user.isWhatsappNotificationsEnabled()) return "DISABLED_BY_USER";
        String targetPhone = notificationWhatsappTo == null || notificationWhatsappTo.isBlank()
                ? user.getWhatsappNumber() : notificationWhatsappTo;
        if (targetPhone == null || targetPhone.isBlank()) return "NO_NUMBER";
        if (whatsappApiUrl == null || whatsappApiUrl.isBlank() || whatsappApiToken == null || whatsappApiToken.isBlank()) {
            return "NOT_CONFIGURED";
        }
        try {
            RestTemplate restTemplate = new RestTemplate();
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.setBearerAuth(whatsappApiToken);

            String normalizedPhone = targetPhone.replaceAll("[^0-9]", "");
            if (normalizedPhone.startsWith("0")) normalizedPhone = "250" + normalizedPhone.substring(1);
            Map<String, Object> body = new HashMap<>();
            body.put("messaging_product", "whatsapp");
            body.put("to", normalizedPhone);
            body.put("type", "text");
            body.put("text", Map.of("body", "*IKIMINA — " + title + "*\n" + message));

            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(body, headers);
            restTemplate.exchange(whatsappApiUrl, HttpMethod.POST, entity, String.class);
            return "SENT";
        } catch (Exception e) {
            return "FAILED";
        }
    }
}

