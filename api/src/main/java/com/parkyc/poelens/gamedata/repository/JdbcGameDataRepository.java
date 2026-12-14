package com.parkyc.poelens.gamedata.repository;

import com.parkyc.poelens.gamedata.domain.GameEntry;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;

@Repository
public class JdbcGameDataRepository implements GameDataRepository {
    private static final RowMapper<GameEntry> ENTRY = (rs, row) -> new GameEntry(
            rs.getString("game_version"), rs.getString("entry_type"), rs.getString("entry_id"),
            rs.getString("name_en"), rs.getString("name_ko"), rs.getString("category"),
            rs.getString("metadata_id"), rs.getString("base_name"), rs.getString("icon_url"),
            rs.getString("description"), rs.getString("source"));

    private final NamedParameterJdbcTemplate jdbc;

    public JdbcGameDataRepository(JdbcTemplate jdbc) {
        this.jdbc = new NamedParameterJdbcTemplate(jdbc);
    }

    @Override
    public List<String> versions() {
        return jdbc.getJdbcOperations().queryForList("SELECT game_version FROM game_version", String.class)
                .stream().sorted((a, b) -> Arrays.compare(parts(b), parts(a))).toList();
    }

    private static int[] parts(String version) {
        return Arrays.stream(version.split("\\.")).mapToInt(Integer::parseInt).toArray();
    }

    @Override
    public Optional<GameEntry> find(String version, String type, String id) {
        return jdbc.query("""
                SELECT * FROM game_entry
                WHERE game_version = :version AND entry_type = :type AND entry_id = :id
                """, new MapSqlParameterSource("version", version).addValue("type", type).addValue("id", id), ENTRY)
                .stream().findFirst();
    }

    @Override
    public List<GameEntry> search(String version, String type, String query, String category, int limit, boolean prefixOnly) {
        String prefix = query.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
        var params = new MapSqlParameterSource("version", version)
                .addValue("query", query).addValue("prefix", prefix)
                .addValue("pattern", prefixOnly ? prefix : "%" + prefix).addValue("limit", limit);
        String sql = "SELECT * FROM game_entry WHERE game_version = :version";
        if (type != null) {
            sql += " AND entry_type = :type";
            params.addValue("type", type);
        }
        if (category != null) {
            sql += " AND category = :category";
            params.addValue("category", category);
        }
        sql += """
                 AND (lower(name_en) LIKE :pattern ESCAPE '!' OR name_ko LIKE :pattern ESCAPE '!'
                      OR lower(base_name) LIKE :pattern ESCAPE '!' OR lower(entry_id) LIKE :pattern ESCAPE '!')
                ORDER BY CASE WHEN lower(name_en) = :query OR name_ko = :query OR lower(entry_id) = :query THEN 0
                              WHEN lower(name_en) LIKE :prefix ESCAPE '!' OR name_ko LIKE :prefix ESCAPE '!' THEN 1
                              ELSE 2 END, name_en, entry_type, entry_id
                LIMIT :limit
                """;
        return jdbc.query(sql, params, ENTRY);
    }
}
