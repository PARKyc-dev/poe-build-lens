package com.parkyc.poelens.health.service;

import com.parkyc.poelens.common.code.ErrorCode;
import com.parkyc.poelens.config.exception.PoeLensException;
import com.parkyc.poelens.health.domain.dto.DatabaseHealth;
import com.parkyc.poelens.health.repository.DatabaseHealthRepository;
import org.springframework.stereotype.Service;

@Service
public class DatabaseHealthService {
    private final DatabaseHealthRepository repository;

    public DatabaseHealthService(DatabaseHealthRepository repository) {
        this.repository = repository;
    }

    public DatabaseHealth check() {
        if (!repository.isAvailable()) {
            throw new PoeLensException(ErrorCode.DB_UNAVAILABLE);
        }
        return new DatabaseHealth("UP");
    }
}
