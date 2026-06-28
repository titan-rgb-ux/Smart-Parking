-- ParkFlow Database Setup
-- Run this once against your PostgreSQL database

CREATE TYPE slot_status AS ENUM ('free', 'occupied');

CREATE TABLE IF NOT EXISTS parking_slots (
  id            SERIAL PRIMARY KEY,
  slot_number   TEXT NOT NULL UNIQUE,
  status        slot_status NOT NULL DEFAULT 'free',
  sensor_id     TEXT,
  vehicle_number TEXT,
  last_updated  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id              SERIAL PRIMARY KEY,
  slot_id         INTEGER NOT NULL REFERENCES parking_slots(id) ON DELETE CASCADE,
  slot_number     TEXT NOT NULL,
  action          TEXT NOT NULL,
  previous_status TEXT,
  new_status      TEXT,
  triggered_by    TEXT NOT NULL DEFAULT 'system',
  timestamp       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed sample data
INSERT INTO parking_slots (slot_number, status, sensor_id) VALUES
  ('A-01','free','IR001'),('A-02','occupied','IR002'),('A-03','free','IR003'),
  ('A-04','occupied','IR004'),('A-05','free','IR005'),('A-06','free','IR006'),
  ('B-01','occupied','IR007'),('B-02','free','IR008'),('B-03','occupied','IR009'),
  ('B-04','free','IR010'),('B-05','free','IR011'),('B-06','occupied','IR012'),
  ('C-01','free','IR013'),('C-02','free','IR014'),('C-03','occupied','IR015'),
  ('C-04','free','IR016'),('C-05','occupied','IR017'),('C-06','free','IR018')
ON CONFLICT (slot_number) DO NOTHING;
