import { Router } from "express";
import { exec } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import { query } from "../db/index.js";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── ML_DIR resolution ──────────────────────────────────────────────────────
// Priority 1: ML_DIR env var (set in .env — most reliable)
// Priority 2: Walk up from this file's location looking for the ml/ folder
function resolveMLDir() {
  if (process.env.ML_DIR && process.env.ML_DIR.trim() !== "") {
    return process.env.ML_DIR.trim();
  }
  // Walk up from backend/src/routes/ looking for a sibling ml/ folder
  let dir = __dirname;
  for (let i = 0; i < 6; i++) {
    const candidate = path.join(dir, "ml");
    if (fs.existsSync(candidate)) return candidate;
    dir = path.dirname(dir);
  }
  // Last resort: same ../../../../ml as before
  return path.resolve(__dirname, "../../../../ml");
}

const ML_DIR = resolveMLDir();
const SLOT_MAP_PATH = path.join(ML_DIR, "slot_map.json");

console.log(`[predict] ML_DIR resolved to: ${ML_DIR}`);

const router = Router();

function loadSlotMap() {
  try {
    if (fs.existsSync(SLOT_MAP_PATH)) {
      return JSON.parse(fs.readFileSync(SLOT_MAP_PATH, "utf8"));
    }
  } catch {}
  return {};
}

// Try python, python3, py in order
function getPythonCmd() {
  return new Promise((resolve) => {
    exec("python --version", (err) => {
      if (!err) return resolve("python");
      exec("python3 --version", (err2) => {
        if (!err2) return resolve("python3");
        resolve("py");
      });
    });
  });
}

router.get("/predict", async (req, res) => {
  try {
    // ── 1. Get the most active slot ────────────────────────────
    const activeSlotResult = await query(`
      SELECT slot_number, COUNT(*) AS event_count
      FROM activity_logs
      WHERE new_status IS NOT NULL
      GROUP BY slot_number
      ORDER BY event_count DESC
      LIMIT 1
    `);

    if (!activeSlotResult.rows[0]) {
      return res.status(404).json({ error: "No parking activity found" });
    }

    const mostActiveSlot = activeSlotResult.rows[0].slot_number;

    // ── 2. Get CURRENT real-time status from parking_slots ─────
    // NOTE: We use parking_slots (live state) NOT activity_logs.
    // activity_logs records transitions; its new_status IS the current
    // status, but the ML feature "previous_status" was trained as
    // shift(1) — i.e. "the status just before the NEXT event fires".
    // For inference (predicting what happens next), we must pass the
    // slot's CURRENT live status so the model sees the right context.
    const currentSlotResult = await query(`
      SELECT status
      FROM parking_slots
      WHERE slot_number = $1
    `, [mostActiveSlot]);

    const currentStatus = currentSlotResult.rows[0]?.status ?? "free";

    // ── 3. Date/time features ──────────────────────────────────
    const now = new Date();
    const hour      = now.getHours();
    const day       = now.getDate();
    const month     = now.getMonth() + 1;
    const weekday   = now.getDay();
    const isWeekend = weekday === 0 || weekday === 6 ? 1 : 0;

    // ── 4. Previous status = current live status of the slot ───
    // The model predicts the NEXT state. "previous_status" in the
    // training data was always the status immediately before the next
    // transition. At inference time, the current live status of the
    // slot is exactly that: the state that will precede the next event.
    const previousStatus = currentStatus === "occupied" ? 1 : 0;

    // ── 5. Slot encoding ───────────────────────────────────────
    const slotMap     = loadSlotMap();
    const slotEncoded = slotMap[mostActiveSlot] ?? 0;

    // ── 6. Event count ─────────────────────────────────────────
    const countResult = await query(`
      SELECT COUNT(*) FROM activity_logs WHERE slot_number = $1
    `, [mostActiveSlot]);
    const eventCount = parseInt(countResult.rows[0].count, 10);

    // ── 7. Run prediction ──────────────────────────────────────
    const pythonCmd  = await getPythonCmd();
    const scriptPath = path.join(ML_DIR, "predict.py");
    const command    = `"${pythonCmd}" "${scriptPath}" ${hour} ${day} ${month} ${weekday} ${isWeekend} ${slotEncoded} ${previousStatus} ${eventCount}`;

    console.log(`[predict] Running: ${command}`);

    exec(command, (error, stdout, stderr) => {
      if (stderr) console.error("[predict] stderr:", stderr.trim());
      if (error) {
        console.error("[predict] exec error:", error.message);
        return res.status(500).json({ error: error.message, mlDir: ML_DIR });
      }

      const raw = stdout.trim();
      console.log("[predict] output:", raw);

      try {
        const result    = JSON.parse(raw);
        result.slot     = mostActiveSlot;
        result.eventCount = eventCount;
        result.currentStatus = currentStatus; // live slot state for UI context
        res.json(result);
      } catch {
        res.status(500).json({ error: "Failed to parse ML response", output: raw });
      }
    });

  } catch (err) {
    console.error("[predict] route error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

export default router;
