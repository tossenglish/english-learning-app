CREATE TABLE IF NOT EXISTS classroom_content (
  id integer PRIMARY KEY,
  presets jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
