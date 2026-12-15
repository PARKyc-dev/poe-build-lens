package com.parkyc.poelens.search;

import com.parkyc.poelens.gamedata.repository.CatalogImporter;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class CatalogApiTest {
    @Autowired
    private MockMvc mvc;

    @Value("classpath*:catalog/*/catalog.json")
    private Resource[] catalogs;

    private String packagedVersion() throws Exception {
        assertThat(catalogs).hasSize(1);
        return catalogs[0].getFile().getParentFile().getName();
    }

    @Test
    void readsVersionedDetailsFromThePackagedCatalog() throws Exception {
        mvc.perform(get("/api/game/versions"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.returnObject[0]").value(packagedVersion()));
        mvc.perform(get("/api/game/gems/SkillGemFireball").param("version", packagedVersion()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.returnObject.nameEn").value("Fireball"))
                .andExpect(jsonPath("$.returnObject.metadataId").value("Metadata/Items/Gems/SkillGemFireball"))
                .andExpect(jsonPath("$.returnObject.iconUrl").value("https://web.poecdn.com/image/Art/2DItems/Gems/Fireball.png"));
        mvc.perform(get("/api/game/modifiers/Strength1"))
                .andExpect(jsonPath("$.returnObject.description").value("+(8-12) to Strength"));
        mvc.perform(get("/api/game/items/missing"))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/game/gems/SkillGemFireball").param("version", "3.13"))
                .andExpect(status().isNotFound());
    }

    @Test
    void exposesOnlyTheLatestCatalog() throws Exception {
        mvc.perform(get("/api/search/passives").param("q", "Chaos Inoculation"))
                .andExpect(jsonPath("$.returnObject[0].version").value(packagedVersion()));
        for (String version : java.util.List.of("3.27", "3.28", "3.29")) {
            mvc.perform(get("/api/search").param("q", "Chaos Inoculation").param("version", version))
                    .andExpect(status().isNotFound());
            mvc.perform(get("/api/search/gems").param("q", "Fireball").param("version", version))
                    .andExpect(status().isNotFound());
        }
    }

    @Test
    void searchesByNameAcrossTypesAndFiltersByCategory() throws Exception {
        mvc.perform(get("/api/search").param("q", "  fIrEbALL ").param("limit", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.returnObject", hasSize(1)))
                .andExpect(jsonPath("$.returnObject[0].nameEn").value("Fireball"));
        mvc.perform(get("/api/search/items").param("q", "Ambush").param("category", "boots"))
                .andExpect(jsonPath("$.returnObject[0].nameEn").value("Ambush Boots"));
        mvc.perform(get("/api/search/passives").param("q", "Chaos Inoculation"))
                .andExpect(jsonPath("$.returnObject[0].nameEn").value("Chaos Inoculation"));
        mvc.perform(get("/api/search/autocomplete").param("q", "화염구"))
                .andExpect(jsonPath("$.returnObject[0].nameEn").value("Fireball"));
    }

    @Test
    @Transactional
    void updatesOnlyChangedVersionsAndKeepsTheNewestVersionFirst(
            @Autowired JdbcTemplate jdbc, @Autowired CatalogImporter importer) throws Exception {
        jdbc.update("INSERT INTO game_version (game_version, pob_commit, checksum) VALUES ('3.0', 'old', 'old')");
        jdbc.update("UPDATE game_entry SET name_en = 'sentinel' WHERE entry_id = 'SkillGemFireball'");
        importer.run(null);
        assertThat(jdbc.queryForObject("SELECT name_en FROM game_entry WHERE entry_id = 'SkillGemFireball'",
                String.class)).isEqualTo("sentinel");

        jdbc.update("UPDATE game_version SET checksum = 'changed' WHERE game_version = ?", packagedVersion());
        importer.run(null);
        mvc.perform(get("/api/game/gems/SkillGemFireball"))
                .andExpect(jsonPath("$.returnObject.nameEn").value("Fireball"));
        mvc.perform(get("/api/game/versions"))
                .andExpect(jsonPath("$.returnObject", hasSize(1)));
        mvc.perform(get("/api/search").param("q", "Fireball").param("version", "3.0"))
                .andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM game_version WHERE game_version = '3.0'",
                Integer.class)).isEqualTo(1);
    }

    @Test
    void boundsSearchAndTreatsWildcardsAsText() throws Exception {
        mvc.perform(get("/api/search").param("q", " "))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/search").param("q", "gem").param("limit", "101"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/search/items").param("q", "%_"))
                .andExpect(jsonPath("$.returnObject").isEmpty());
    }
}
