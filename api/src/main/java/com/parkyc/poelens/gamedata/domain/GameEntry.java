package com.parkyc.poelens.gamedata.domain;

public record GameEntry(String version, String type, String id, String nameEn, String nameKo,
                        String category, String metadataId, String baseName, String iconUrl,
                        String description, String source) {
}
