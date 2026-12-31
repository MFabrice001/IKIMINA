package rw.ikimina.websocket;

import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import rw.ikimina.security.JwtUtil;

import java.net.URI;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArraySet;

@Component
public class NotificationWebSocketHandler extends TextWebSocketHandler {

    private final JwtUtil jwtUtil;
    private final Set<WebSocketSession> sessions = new CopyOnWriteArraySet<>();
    private final Map<String, String> sessionEmailMap = new ConcurrentHashMap<>();
    private final Map<String, String> sessionRoleMap = new ConcurrentHashMap<>();

    public NotificationWebSocketHandler(JwtUtil jwtUtil) {
        this.jwtUtil = jwtUtil;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        sessions.add(session);
        URI uri = session.getUri();
        if (uri != null && uri.getQuery() != null) {
            String[] params = uri.getQuery().split("&");
            for (String p : params) {
                if (p.startsWith("token=")) {
                    String token = p.substring(6);
                    try {
                        String email = jwtUtil.extractEmail(token);
                        if (email != null) {
                            sessionEmailMap.put(session.getId(), email.toLowerCase());
                        }
                    } catch (Exception ignored) {
                    }
                } else if (p.startsWith("email=")) {
                    sessionEmailMap.putIfAbsent(session.getId(), java.net.URLDecoder.decode(p.substring(6), java.nio.charset.StandardCharsets.UTF_8).toLowerCase());
                } else if (p.startsWith("role=")) {
                    sessionRoleMap.put(session.getId(), p.substring(5).toUpperCase());
                }
            }
        }
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        String payload = message.getPayload();
        if ("PING".equalsIgnoreCase(payload)) {
            session.sendMessage(new TextMessage("{\"type\":\"PONG\"}"));
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        sessions.remove(session);
        sessionEmailMap.remove(session.getId());
        sessionRoleMap.remove(session.getId());
    }

    public int getActiveSessionCount() {
        return sessions.size();
    }

    public void sendToUser(String email, String jsonPayload) {
        if (email == null) return;
        String target = email.toLowerCase();
        for (WebSocketSession session : sessions) {
            if (!session.isOpen()) continue;
            String sessionEmail = sessionEmailMap.get(session.getId());
            if (target.equals(sessionEmail)) {
                safeSend(session, jsonPayload);
            }
        }
    }

    public void sendToRoles(Set<String> roles, String jsonPayload) {
        for (WebSocketSession session : sessions) {
            if (!session.isOpen()) continue;
            String sessionRole = sessionRoleMap.get(session.getId());
            if (sessionRole != null && roles.contains(sessionRole)) {
                safeSend(session, jsonPayload);
            }
        }
    }

    public void broadcast(String jsonPayload) {
        for (WebSocketSession session : sessions) {
            if (session.isOpen()) {
                safeSend(session, jsonPayload);
            }
        }
    }

    private void safeSend(WebSocketSession session, String jsonPayload) {
        try {
            synchronized (session) {
                session.sendMessage(new TextMessage(jsonPayload));
            }
        } catch (Exception ignored) {
        }
    }
}

