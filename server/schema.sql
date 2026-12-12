CREATE TABLE IF NOT EXISTS dhv_cases (
  id uuid PRIMARY KEY,
  owner text NOT NULL,
  expires timestamptz NOT NULL DEFAULT now() + interval '24 hours',
  state jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS dhv_expiry ON dhv_cases(expires);
