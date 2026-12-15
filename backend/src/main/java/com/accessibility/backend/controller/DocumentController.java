package com.accessibility.backend.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.client.RestClientResponseException;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {

    private final String UPLOAD_DIR = "uploads/";
    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${ai.service.url:http://localhost:8000}")
    private String aiServiceUrl;

    public DocumentController() {
        File directory = new File(UPLOAD_DIR);
        if (!directory.exists()) {
            directory.mkdirs();
        }
    }

    @PostMapping("/upload")
    public ResponseEntity<Map<String, Object>> uploadDocument(@RequestParam("file") MultipartFile file) {
        Map<String, Object> response = new HashMap<>();
        
        if (file.isEmpty()) {
            response.put("message", "File is empty");
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(response);
        }

        try {
            String originalFilename = file.getOriginalFilename();
            String extension = originalFilename != null && originalFilename.contains(".") ? 
                originalFilename.substring(originalFilename.lastIndexOf(".")) : "";
            String newFilename = UUID.randomUUID().toString() + extension;
            
            Path path = Paths.get(UPLOAD_DIR + newFilename);
            Files.write(path, file.getBytes());

            // Forward to Python AI Service
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);

            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("file", new ByteArrayResource(file.getBytes()) {
                @Override
                public String getFilename() {
                    return originalFilename;
                }
            });

            HttpEntity<MultiValueMap<String, Object>> requestEntity = new HttpEntity<>(body, headers);
            
            ResponseEntity<Map> aiResponse = restTemplate.postForEntity(
                aiServiceUrl + "/analyze", requestEntity, Map.class);
            Map<String, Object> aiData = aiResponse.getBody();

            response.put("message", "File uploaded and analyzed successfully");
            response.put("documentId", newFilename);
            response.put("originalName", originalFilename);
            response.put("analysis", aiData);
            
            return ResponseEntity.ok(response);
        } catch (RestClientResponseException e) {
            String aiError = e.getResponseBodyAsString();
            response.put("message", "AI service error (HTTP " + e.getStatusCode().value() + "): "
                    + (aiError == null || aiError.isBlank() ? e.getStatusText() : aiError));
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(response);
        } catch (IOException e) {
            response.put("message", "Failed to process file locally: " + e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(response);
        } catch (Exception e) {
            response.put("message", "AI Analysis failed: " + e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(response);
        }
    }

    @PostMapping("/ask")
    public ResponseEntity<Map> askQuestion(@RequestBody Map<String, String> payload) {
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, String>> requestEntity = new HttpEntity<>(payload, headers);
            
            ResponseEntity<Map> aiResponse = restTemplate.postForEntity(
                aiServiceUrl + "/ask", 
                requestEntity, 
                Map.class
            );
            return ResponseEntity.ok(aiResponse.getBody());
        } catch (Exception e) {
            Map<String, String> error = new HashMap<>();
            error.put("answer", "Failed to communicate with AI service: " + e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error);
        }
    }

    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> health() {
        Map<String, String> status = new HashMap<>();
        status.put("status", "ok");
        try {
            ResponseEntity<Map> aiHealth = restTemplate.getForEntity(
                aiServiceUrl + "/health", Map.class);
            status.put("ai_service", "connected");
            Object aiMode = aiHealth.getBody() == null ? null : aiHealth.getBody().get("ai_mode");
            if (aiMode != null) {
                status.put("ai_mode", aiMode.toString());
            }
        } catch (Exception e) {
            status.put("ai_service", "disconnected");
        }
        return ResponseEntity.ok(status);
    }
}
