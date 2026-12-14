package com.parkyc.poelens.health.controller;

import com.parkyc.poelens.health.domain.dto.DatabaseHealth;
import com.parkyc.poelens.health.service.DatabaseHealthService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class DatabaseHealthController {
    private final DatabaseHealthService service;

    public DatabaseHealthController(DatabaseHealthService service) {
        this.service = service;
    }

    @GetMapping("/api/health/db")
    public DatabaseHealth check() {
        return service.check();
    }
}
