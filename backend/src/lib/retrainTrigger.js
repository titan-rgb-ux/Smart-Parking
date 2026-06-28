import { exec } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import { query } from "../db/index.js";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const RETRAIN_EVERY = 10;

// Same ML_DIR resolution as predict.js
function resolveMLDir() {
  if (process.env.ML_DIR && process.env.ML_DIR.trim() !== "") {
    return process.env.ML_DIR.trim();
  }
  let dir = __dirname;
  for (let i = 0; i < 6; i++) {
    const candidate = path.join(dir, "ml");
    if (fs.existsSync(candidate)) return candidate;
    dir = path.dirname(dir);
  }
  return path.resolve(__dirname, "../../../../ml");
}

const ML_DIR = resolveMLDir();
const DB_URL  = process.env.DATABASE_URL || "";

let isRetraining = false;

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

export async function maybeRetrain() {
  if (isRetraining) return;

  const result = await query(`
    SELECT COUNT(*) FROM activity_logs
    WHERE previous_status IS NOT NULL
  `);
  const total = parseInt(result.rows[0].count, 10);

  if (total === 0 || total % RETRAIN_EVERY !== 0) return;

  isRetraining = true;
  console.log(`[retrain] Triggered at ${total} events — retraining Random Forest...`);

  const pythonCmd  = await getPythonCmd();
  const scriptPath = path.join(ML_DIR, "retrain.py");
  const cmd        = `"${pythonCmd}" "${scriptPath}" "${DB_URL}"`;

  exec(cmd, (error, stdout, stderr) => {
    isRetraining = false;

    if (error) {
      console.error("[retrain] Failed:", error.message);
      if (stderr) console.error("[retrain] stderr:", stderr.trim());
      return;
    }

    try {
      const result = JSON.parse(stdout.trim());
      if (result.success) {
        console.log(
          `[retrain] ✅ Done — Accuracy: ${result.accuracy}% | ` +
          `Records: ${result.trainingRecords} | ` +
          `Slots: ${result.slots.join(", ")}`
        );
      } else {
        console.warn("[retrain] ⚠️", result.error);
      }
    } catch {
      console.error("[retrain] Could not parse output:", stdout);
    }
  });
}
