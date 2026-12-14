package com.parkyc.poelens.gamedata.controller;

import com.parkyc.poelens.gamedata.domain.GameEntry;
import com.parkyc.poelens.gamedata.service.GameDataService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/game")
public class GameDataController {
    private final GameDataService gameData;

    public GameDataController(GameDataService gameData) {
        this.gameData = gameData;
    }

    @GetMapping("/versions")
    public List<String> versions() {
        return gameData.versions();
    }

    @GetMapping("/{type:items|gems|passives|modifiers}/{id}")
    public GameEntry detail(@PathVariable String type, @PathVariable String id,
                            @RequestParam(required = false) String version) {
        return gameData.get(version, type, id);
    }
}
