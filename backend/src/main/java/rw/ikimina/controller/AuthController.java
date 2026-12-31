package rw.ikimina.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import rw.ikimina.dto.AuthRequest;
import rw.ikimina.dto.AuthResponse;
import rw.ikimina.model.User;
import rw.ikimina.service.AuthService;

import java.util.List;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "*")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/auth/login")
    public ResponseEntity<AuthResponse> login(@RequestBody AuthRequest request) {
        return ResponseEntity.ok(authService.authenticate(request));
    }

    @GetMapping("/demo/users")
    public ResponseEntity<List<User>> getDemoUsers() {
        return ResponseEntity.ok(authService.getDemoUsers());
    }

    @PostMapping("/demo/switch")
    public ResponseEntity<AuthResponse> switchDemoUser(@RequestParam String email) {
        return ResponseEntity.ok(authService.demoLogin(email));
    }
}
