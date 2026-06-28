import { Router } from "express";
import { query } from "../db/index.js";

const router = Router();

router.get("/peak-hour", async (req, res) => {
  try {
    const result = await query(`
      SELECT
        EXTRACT(HOUR FROM timestamp) AS hour,
        COUNT(*) AS total
      FROM activity_logs
      WHERE new_status = 'occupied'
      GROUP BY hour
      ORDER BY total DESC
      LIMIT 1
    `);

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "No occupancy data found"
      });
    }

    const peak = result.rows[0];

    res.json({
      peakHour: Number(peak.hour),
      events: Number(peak.total)
    });

  } catch (error) {
    console.error("Peak Hour Error:", error);

    res.status(500).json({
      error: "Failed to fetch peak hour analytics"
    });
  }
});

export default router;