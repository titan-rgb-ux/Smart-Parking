import { Router } from "express";
import { query } from "../db/index.js";
import { getIO } from "../lib/socket.js";
import { maybeRetrain } from "../lib/retrainTrigger.js";

const router = Router();

// POST /api/update  — ESP8266 ultrasonic sensor
// Body: { "distance": <float cm>, "slotNumber": "A-01" (optional), "sensorId": "HC-SR04" (optional) }
router.post("/update", async (req, res) => {
  try {
    const { distance, slotNumber: rawSlot, sensorId: rawSensor } = req.body;

    if (distance === undefined || distance === null) {
      return res.status(400).json({ error: "distance field is required" });
    }

    const distanceCm = parseFloat(distance);
    const status     = distanceCm <= 20 ? "occupied" : "free";
    const slotNumber = rawSlot   || "A-01";
    const sensorId   = rawSensor || "HC-SR04";

    const existingRes = await query(
      "SELECT * FROM parking_slots WHERE slot_number = $1",
      [slotNumber]
    );

    let updated;
    if (existingRes.rows.length === 0) {
      const ins = await query(
        `INSERT INTO parking_slots (slot_number, status, sensor_id, last_updated, created_at, updated_at)
         VALUES ($1, $2, $3, NOW(), NOW(), NOW()) RETURNING *`,
        [slotNumber, status, sensorId]
      );
      updated = ins.rows[0];
    } else {
      const existing = existingRes.rows[0];
      const upd = await query(
        `UPDATE parking_slots
         SET status=$1, sensor_id=$2, last_updated=NOW(), updated_at=NOW()
         WHERE slot_number=$3 RETURNING *`,
        [status, sensorId, slotNumber]
      );
      updated = upd.rows[0];

      if (status !== existing.status) {
        await query(
          `INSERT INTO activity_logs
             (slot_id, slot_number, action, previous_status, new_status, triggered_by, timestamp)
           VALUES ($1,$2,$3,$4,$5,$6,NOW())`,
          [
            updated.id, updated.slot_number,
            `Sensor: ${status} (${distanceCm.toFixed(1)} cm)`,
            existing.status, status, `sensor:${sensorId}`
          ]
        );

        // ── Auto-retrain check (every 10 new status-change events) ──
        maybeRetrain().catch((err) =>
          console.error("[retrain] background error:", err.message)
        );
      }
    }

    const payload = {
      id:            updated.id,
      slotNumber:    updated.slot_number,
      status:        updated.status,
      sensorId:      updated.sensor_id,
      vehicleNumber: updated.vehicle_number,
      lastUpdated:   updated.last_updated,
      createdAt:     updated.created_at,
      updatedAt:     updated.updated_at,
    };

    try {
      const io = getIO();
      io.emit("slot:update", payload);
      const logRes = await query(
        "SELECT * FROM activity_logs ORDER BY id DESC LIMIT 1"
      );
      if (logRes.rows[0]) io.emit("activity:new", logRes.rows[0]);
    } catch (_) {}

    console.log(`[ESP8266] Slot ${slotNumber}: ${distanceCm.toFixed(1)}cm → ${status}`);
    res.json({ ok: true, distance: distanceCm, status, slot: payload });

  } catch (err) {
    console.error("ESP sensor update error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/sensor-update — kept for compatibility
router.post("/sensor-update", async (req, res) => {
  try {
    const { sensorId, slotNumber, status } = req.body;
    if (!sensorId || !slotNumber || !["free", "occupied"].includes(status)) {
      return res.status(400).json({ error: "sensorId, slotNumber, and valid status are required" });
    }
    const existingRes = await query(
      "SELECT * FROM parking_slots WHERE slot_number = $1", [slotNumber]
    );
    if (!existingRes.rows[0]) return res.status(404).json({ error: "Slot not found" });
    const existing = existingRes.rows[0];

    const upd = await query(
      `UPDATE parking_slots SET status=$1, sensor_id=$2, last_updated=NOW(), updated_at=NOW()
       WHERE slot_number=$3 RETURNING *`,
      [status, sensorId, slotNumber]
    );
    const updated = {
      id: upd.rows[0].id, slotNumber: upd.rows[0].slot_number,
      status: upd.rows[0].status, sensorId: upd.rows[0].sensor_id,
      vehicleNumber: upd.rows[0].vehicle_number, lastUpdated: upd.rows[0].last_updated,
      createdAt: upd.rows[0].created_at, updatedAt: upd.rows[0].updated_at,
    };

    if (status !== existing.status) {
      await query(
        `INSERT INTO activity_logs (slot_id,slot_number,action,previous_status,new_status,triggered_by,timestamp)
         VALUES ($1,$2,$3,$4,$5,$6,NOW())`,
        [updated.id, updated.slotNumber, `Sensor update: ${status}`, existing.status, status, `sensor:${sensorId}`]
      );

      // ── Auto-retrain check ──
      maybeRetrain().catch((err) =>
        console.error("[retrain] background error:", err.message)
      );
    }

    try {
      const io = getIO();
      io.emit("slot:update", updated);
      const logRes = await query("SELECT * FROM activity_logs ORDER BY id DESC LIMIT 1");
      if (logRes.rows[0]) io.emit("activity:new", logRes.rows[0]);
    } catch (_) {}

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
