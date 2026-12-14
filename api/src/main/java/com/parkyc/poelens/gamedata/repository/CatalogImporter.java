package com.parkyc.poelens.gamedata.repository;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.parkyc.poelens.gamedata.domain.GameEntry;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.List;

@Component
public class CatalogImporter implements ApplicationRunner {
    private final Resource[] catalogs;
    private final JdbcTemplate jdbc;

    public CatalogImporter(@Value("classpath*:catalog/*/catalog.json") Resource[] catalogs, JdbcTemplate jdbc) {
        this.catalogs = catalogs;
        this.jdbc = jdbc;
    }

    private record Catalog(String version, String pobCommit, List<GameEntry> entries) {}

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void run(ApplicationArguments args) throws Exception {
        if (catalogs.length == 0) throw new IllegalStateException("No game catalog packaged");
        ObjectMapper mapper = new ObjectMapper();
        for (Resource resource : catalogs) {
            byte[] bytes = resource.getContentAsByteArray();
            String checksum = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
            if (!jdbc.queryForList("SELECT game_version FROM game_version WHERE checksum = ?",
                    String.class, checksum).isEmpty()) {
                continue;
            }
            Catalog catalog = mapper.readValue(bytes, Catalog.class);
            if (catalog.entries().isEmpty()) throw new IllegalStateException("Empty game catalog");
            replaceVersion(catalog, checksum);
        }
    }

    private void replaceVersion(Catalog catalog, String checksum) {
        String version = catalog.version();
        int updated = jdbc.update("""
                UPDATE game_version SET checksum = ?, pob_commit = ?, imported_at = CURRENT_TIMESTAMP
                WHERE game_version = ?
                """, checksum, catalog.pobCommit(), version);
        if (updated == 0) {
            jdbc.update("INSERT INTO game_version (game_version, pob_commit, checksum) VALUES (?, ?, ?)",
                    version, catalog.pobCommit(), checksum);
        } else {
            jdbc.update("DELETE FROM game_entry WHERE game_version = ?", version);
        }
        jdbc.batchUpdate("""
                INSERT INTO game_entry (game_version, entry_type, entry_id, name_en, name_ko, category,
                                        metadata_id, base_name, icon_url, description, source)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, catalog.entries(), 250, (statement, entry) -> {
            statement.setString(1, version);
            statement.setString(2, entry.type());
            statement.setString(3, entry.id());
            statement.setString(4, entry.nameEn());
            statement.setString(5, entry.nameKo());
            statement.setString(6, entry.category());
            statement.setString(7, entry.metadataId());
            statement.setString(8, entry.baseName());
            statement.setString(9, entry.iconUrl());
            statement.setString(10, entry.description());
            statement.setString(11, entry.source());
        });
    }
}
