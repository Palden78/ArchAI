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
