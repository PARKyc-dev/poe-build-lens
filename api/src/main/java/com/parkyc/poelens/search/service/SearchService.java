package com.parkyc.poelens.search.service;

import com.parkyc.poelens.common.code.ErrorCode;
import com.parkyc.poelens.config.exception.PoeLensException;
import com.parkyc.poelens.gamedata.domain.GameEntry;
import com.parkyc.poelens.gamedata.service.GameDataService;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Locale;

@Service
public class SearchService {
    private final GameDataService gameData;

    public SearchService(GameDataService gameData) {
        this.gameData = gameData;
    }

    public List<GameEntry> search(String query, String type, String category, String version, int limit) {
        String term = query.strip().toLowerCase(Locale.ROOT);
        if (term.isEmpty() || term.length() > 100 || limit < 1 || limit > 100) {
            throw new PoeLensException(ErrorCode.INVALID_GAME_SEARCH);
        }
        boolean autocomplete = "autocomplete".equals(type);
        String filter = category == null ? null : category.strip().toLowerCase(Locale.ROOT);
        return gameData.search(version, autocomplete ? null : type, term, filter, limit, autocomplete);
    }
}
