package com.parkyc.poelens.search.controller;

import com.parkyc.poelens.gamedata.domain.GameEntry;
import com.parkyc.poelens.search.service.SearchService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/search")
public class SearchController {
    private final SearchService service;

    public SearchController(SearchService service) {
        this.service = service;
    }

    @GetMapping({"", "/{type:items|gems|passives|modifiers|autocomplete}"})
    public List<GameEntry> search(@RequestParam(defaultValue = "") String q,
                                  @PathVariable(required = false) String type,
                                  @RequestParam(required = false) String category,
                                  @RequestParam(required = false) String version,
                                  @RequestParam(defaultValue = "20") int limit) {
        return service.search(q, type, category, version, limit);
    }
}
