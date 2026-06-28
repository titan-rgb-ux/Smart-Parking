import { Router } from "express";
import { query } from "../db/index.js";

const router = Router();

router.get("/most-used-slot", async (req, res) => {
  try {
    const result = await query(`
      SELECT
        slot_number,
        COUNT(*) AS total
      FROM activity_logs
      GROUP BY slot_number
      ORDER BY total DESC
      LIMIT 1
    `);

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "No slot activity found"
      });
    }

    const slot = result.rows[0];

    res.json({
      slot: slot.slot_number,
      events: Number(slot.total)
    });

  } catch (error) {

    console.error(error);

    res.status(500).json({
      error: "Failed to fetch slot analytics"
    });

  }
});

export default router;