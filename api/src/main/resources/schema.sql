CREATE TABLE IF NOT EXISTS openai_daily_usage (
    usage_date DATE PRIMARY KEY,
    request_count INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS game_version (
    game_version VARCHAR(32) PRIMARY KEY,
    pob_commit VARCHAR(64) NOT NULL,
    checksum VARCHAR(64) NOT NULL,
    imported_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS game_entry (
    game_version VARCHAR(32) NOT NULL REFERENCES game_version(game_version),
    entry_type VARCHAR(20) NOT NULL,
    entry_id VARCHAR(200) NOT NULL,
    name_en TEXT NOT NULL,
    name_ko TEXT,
    category VARCHAR(64) NOT NULL,
    metadata_id TEXT,
    base_name TEXT,
    icon_url TEXT,
    description TEXT,
    source VARCHAR(100) NOT NULL,
    PRIMARY KEY (game_version, entry_type, entry_id)
);

CREATE INDEX IF NOT EXISTS game_entry_category ON game_entry(game_version, category);
