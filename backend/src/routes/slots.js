import { Router } from "express";
import { query } from "../db/index.js";
import { getIO } from "../lib/socket.js";
const router = Router();

function mapSlot(row) {
  return {
    id: row.id,
    slotNumber: row.slot_number,
    status: row.status,
    sensorId: row.sensor_id,
    vehicleNumber: row.vehicle_number,
    lastUpdated: row.last_updated,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get("/slots", async (req, res) => {
  const { status } = req.query;
  let sql = "SELECT * FROM parking_slots";
  const params = [];
  if (status === "free" || status === "occupied") {
    sql += " WHERE status = $1";
    params.push(status);
  }
  sql += " ORDER BY slot_number";
  const result = await query(sql, params);
  res.json(result.rows.map(mapSlot));
});

router.post("/slots", async (req, res) => {
  const { slotNumber, sensorId, status = "free" } = req.body;
  if (!slotNumber) {
    return res.status(400).json({ error: "slotNumber is required" });
  }
  const result = await query(
    `INSERT INTO parking_slots (slot_number, status, sensor_id, last_updated, created_at, updated_at)
     VALUES ($1, $2, $3, NOW(), NOW(), NOW()) RETURNING *`,
    [slotNumber, status, sensorId || null]
  );
  const slot = mapSlot(result.rows[0]);
  await query(
    `INSERT INTO activity_logs (slot_id, slot_number, action, previous_status, new_status, triggered_by, timestamp)
     VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
    [slot.id, slot.slotNumber, "Slot created", null, slot.status, "admin"]
  );
  try { getIO().emit("slot:update", slot); } catch {}
  res.status(201).json(slot);
});

router.get("/slots/:id", async (req, res) => {
  const result = await query("SELECT * FROM parking_slots WHERE id = $1", [req.params.id]);
  if (!result.rows[0]) return res.status(404).json({ error: "Not found" });
  res.json(mapSlot(result.rows[0]));
});

router.put("/slots/:id", async (req, res) => {
  const existingRes = await query("SELECT * FROM parking_slots WHERE id = $1", [req.params.id]);
  if (!existingRes.rows[0]) return res.status(404).json({ error: "Not found" });
  const existing = existingRes.rows[0];

  const { status, sensorId, vehicleNumber } = req.body;
  const sets = [];
  const vals = [];
  let idx = 1;
  if (status !== undefined) { sets.push(`status = $${idx++}`); vals.push(status); sets.push(`last_updated = NOW()`); }
  if (sensorId !== undefined) { sets.push(`sensor_id = $${idx++}`); vals.push(sensorId); }
  if (vehicleNumber !== undefined) { sets.push(`vehicle_number = $${idx++}`); vals.push(vehicleNumber); }
  sets.push(`updated_at = NOW()`);
  vals.push(req.params.id);
  const updateRes = await query(
    `UPDATE parking_slots SET ${sets.join(", ")} WHERE id = $${idx} RETURNING *`,
    vals
  );
  const updated = mapSlot(updateRes.rows[0]);
  if (status && status !== existing.status) {
    await query(
      `INSERT INTO activity_logs (slot_id, slot_number, action, previous_status, new_status, triggered_by, timestamp)
       VALUES ($1, $2, $3, $4, $5, $6, NOW()) RETURNING *`,
      [updated.id, updated.slotNumber, `Status changed to ${updated.status}`, existing.status, updated.status, "admin"]
    );
    try {
      const io = getIO();
      io.emit("slot:update", updated);
      const logRes = await query("SELECT * FROM activity_logs ORDER BY id DESC LIMIT 1");
      if (logRes.rows[0]) io.emit("activity:new", logRes.rows[0]);
    } catch {}
  }
  res.json(updated);
});

router.delete("/slots/:id", async (req, res) => {
  const existingRes = await query("SELECT * FROM parking_slots WHERE id = $1", [req.params.id]);
  if (!existingRes.rows[0]) return res.status(404).json({ error: "Not found" });
  await query("DELETE FROM parking_slots WHERE id = $1", [req.params.id]);
  res.status(204).send();
});

export default router;
