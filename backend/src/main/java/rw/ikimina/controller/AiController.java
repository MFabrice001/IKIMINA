package rw.ikimina.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import rw.ikimina.dto.AiChatRequest;
import rw.ikimina.dto.AiChatResponse;
import rw.ikimina.service.AiAssistantService;

import java.util.Map;

@RestController
@RequestMapping("/api/ai")
@CrossOrigin(origins = "*")
public class AiController {

    private final AiAssistantService aiAssistantService;

    public AiController(AiAssistantService aiAssistantService) {
        this.aiAssistantService = aiAssistantService;
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getStatus() {
        return ResponseEntity.ok(aiAssistantService.getStatus());
    }

    @PostMapping("/chat")
    public ResponseEntity<AiChatResponse> chat(
            Authentication authentication,
            @RequestBody AiChatRequest request) {
        return ResponseEntity.ok(aiAssistantService.chat(authentication.getName(), request.getMessage()));
    }
}

