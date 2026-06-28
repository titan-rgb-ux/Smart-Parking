import { Router } from "express";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const META_PATH = path.resolve(__dirname, "../../../../ml/model_meta.json");

const router = Router();

// Default metadata used before any retrain has happened
const DEFAULT_META = {
  model: "Random Forest",
  accuracy: 85.87,
  trainingRecords: 458,
  lastTrained: null,
  slots: ["A-01", "A-02"],
  predictionTarget: "Parking Occupancy",
  features: [
    "hour", "day", "month", "weekday", "is_weekend",
    "slot_encoded", "previous_status", "event_count_per_slot"
  ]
};

router.get("/model-info", (req, res) => {
  try {
    if (fs.existsSync(META_PATH)) {
      const meta = JSON.parse(fs.readFileSync(META_PATH, "utf8"));
      return res.json({ ...DEFAULT_META, ...meta });
    }
  } catch {}
  res.json(DEFAULT_META);
});

export default router;
