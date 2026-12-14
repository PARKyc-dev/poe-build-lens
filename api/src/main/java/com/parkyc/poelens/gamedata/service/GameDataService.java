package com.parkyc.poelens.gamedata.service;

import com.parkyc.poelens.common.code.ErrorCode;
import com.parkyc.poelens.config.exception.PoeLensException;
import com.parkyc.poelens.gamedata.domain.GameEntry;
import com.parkyc.poelens.gamedata.repository.GameDataRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class GameDataService {
    private final GameDataRepository repository;

    public GameDataService(GameDataRepository repository) {
        this.repository = repository;
    }

    public List<String> versions() {
        return repository.versions().stream().limit(1).toList();
    }

    private String resolveVersion(String version) {
        List<String> available = versions();
        if (version == null && !available.isEmpty()) return available.getFirst();
        if (!available.contains(version)) throw new PoeLensException(ErrorCode.GAME_DATA_NOT_FOUND);
        return version;
    }

    public GameEntry get(String version, String type, String id) {
        return repository.find(resolveVersion(version), type, id)
                .orElseThrow(() -> new PoeLensException(ErrorCode.GAME_DATA_NOT_FOUND));
    }

    public List<GameEntry> search(String version, String type, String query, String category, int limit, boolean prefixOnly) {
        return repository.search(resolveVersion(version), type, query, category, limit, prefixOnly);
    }
}
