import { Router } from "express";
import { query } from "../db/index.js";
const router = Router();

router.get("/stats", async (_req, res) => {
  const totalRes = await query("SELECT COUNT(*) FROM parking_slots");
  const freeRes  = await query("SELECT COUNT(*) FROM parking_slots WHERE status = 'free'");
  const occRes   = await query("SELECT COUNT(*) FROM parking_slots WHERE status = 'occupied'");

  const total    = parseInt(totalRes.rows[0].count, 10);
  const free     = parseInt(freeRes.rows[0].count, 10);
  const occupied = parseInt(occRes.rows[0].count, 10);
  const occupancyRate = total > 0 ? Math.round((occupied / total) * 1000) / 10 : 0;

  res.json({ total, free, occupied, occupancyRate });
});

export default router;
