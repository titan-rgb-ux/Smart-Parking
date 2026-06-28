import { createServer } from "http";
import "dotenv/config";
import app from "./app.js";
import { initSocket } from "./lib/socket.js";
import { startSensorSimulator } from "./services/sensorSimulator.js";

const PORT = process.env.PORT || 5000;

const httpServer = createServer(app);
initSocket(httpServer);

httpServer.listen(PORT, () => {
  console.log(`ParkFlow API server running on port ${PORT}`);
  startSensorSimulator(6000);
});
