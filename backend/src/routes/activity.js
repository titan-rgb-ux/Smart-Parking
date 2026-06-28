import { Router } from "express";
import { query } from "../db/index.js";
const router = Router();

router.get("/activity", async (req, res) => {
  const limit = parseInt(req.query.limit, 10) || 20;
  const result = await query(
    "SELECT * FROM activity_logs ORDER BY timestamp DESC LIMIT $1",
    [limit]
  );
  res.json(result.rows.map(row => ({
    id: row.id,
    slotId: row.slot_id,
    slotNumber: row.slot_number,
    action: row.action,
    previousStatus: row.previous_status,
    newStatus: row.new_status,
    triggeredBy: row.triggered_by,
    timestamp: row.timestamp,
  })));
});

export default router;
