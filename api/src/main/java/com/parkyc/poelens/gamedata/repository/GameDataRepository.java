package com.parkyc.poelens.gamedata.repository;

import com.parkyc.poelens.gamedata.domain.GameEntry;

import java.util.List;
import java.util.Optional;

public interface GameDataRepository {
    List<String> versions();

    Optional<GameEntry> find(String version, String type, String id);

    List<GameEntry> search(String version, String type, String query, String category, int limit, boolean prefixOnly);
}
