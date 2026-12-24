CREATE TABLE schema_version (
    version INTEGER PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE document_metadata_and_document_store_map (
    id SERIAL PRIMARY KEY,
    create_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    update_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    document_metadata_id INTEGER NOT NULL,
    document_store_id INTEGER NOT NULL
);


CREATE TABLE document_metadata (
    id SERIAL PRIMARY KEY,
    create_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    update_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    document_name VARCHAR NOT NULL,
    document_s3_location VARCHAR NOT NULL,
    document_file_size BIGINT NOT NULL,
    document_content_type VARCHAR NOT NULL,
    hash VARCHAR,
    embedding_status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    embedding_error TEXT,
    collection_name VARCHAR
);
CREATE INDEX ix_document_metadata_hash ON document_metadata (hash);

-- CREATE TABLE document_processing_task (
--     id SERIAL PRIMARY KEY,
--     create_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     update_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
--     document_store_id INTEGER,
--     document_metadata_id INTEGER,
--     status VARCHAR(50) DEFAULT 'pending',
--     log TEXT
-- );

CREATE TABLE chat_message (
    id SERIAL PRIMARY KEY,
    create_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    update_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    chat_id INTEGER NOT NULL,
    role VARCHAR NOT NULL,
    content TEXT NOT NULL,
    reasoning_content TEXT
);

CREATE TABLE chat_metadata (
    id SERIAL PRIMARY KEY,
    create_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    update_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    chat_name VARCHAR NOT NULL,
    user_id INTEGER NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE table chat_meta_and_document_store_map (
    id SERIAL PRIMARY KEY,
    create_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    update_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    chat_metadata_id INTEGER NOT NULL,
    document_store_id INTEGER NOT NULL
);

CREATE TABLE document_store (
    id SERIAL PRIMARY KEY,
    create_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    update_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    name VARCHAR NOT NULL,
    description TEXT,
    user_id INTEGER
);

CREATE TABLE "user" (
    id SERIAL PRIMARY KEY,
    create_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    update_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    user_email VARCHAR NOT NULL,
    user_name VARCHAR NOT NULL,
    user_password VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    is_superuser BOOLEAN DEFAULT FALSE
);
CREATE UNIQUE INDEX ix_user_user_email ON "user" (user_email);
CREATE UNIQUE INDEX ix_user_user_name ON "user" (user_name);

CREATE TABLE agent_tool_event (
    id SERIAL PRIMARY KEY,
    create_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    message_id INTEGER NOT NULL REFERENCES chat_message(id) ON DELETE CASCADE,
    event_type VARCHAR NOT NULL,
    tool_name VARCHAR NOT NULL,
    input_summary TEXT,
    output_summary TEXT,
    error_message TEXT
);

CREATE TABLE find_record (
    id SERIAL PRIMARY KEY,
    find_id VARCHAR NOT NULL,
    utm_hemisphere VARCHAR(1),
    utm_zone INTEGER,
    area_utm_easting_meters INTEGER,
    area_utm_northing_meters INTEGER,
    context_number INTEGER,
    find_number INTEGER,
    material VARCHAR,
    category VARCHAR,
    director_notes TEXT,
    batch_year INTEGER,
    batch_number INTEGER,
    batch_piece INTEGER,
    weight_grams NUMERIC(10, 2),
    volume_millimeter_cubed BIGINT,
    type VARCHAR,
    opening_date DATE,
    closing_date DATE
);

-- Mark migrations that are included in this initial snapshot as applied
INSERT INTO schema_version (version) VALUES (1);
INSERT INTO schema_version (version) VALUES (2);
