
import app from "./app.js";
import { env } from "./config/env.js";
import { expireUnpaidOrders } from "./services/order.service.js";

const server = app.listen(env.PORT, () => {
  console.log("----------------------------------");
  console.log("       VÉLORA BACKEND API");
  console.log("----------------------------------");
  console.log(`Environment: ${env.NODE_ENV}`);
  console.log(`Port: ${env.PORT}`);
  console.log(`API: http://localhost:${env.PORT}/api`);
  console.log(`Health: http://localhost:${env.PORT}/api/health`);
  console.log("----------------------------------");
});

const runOrderExpiry = async () => {
  try {
    const count = await expireUnpaidOrders();
    if (count > 0) {
      console.log(`Expired ${count} unpaid order(s) and restored reserved stock.`);
    }
  } catch (error) {
    console.error("Unpaid order expiry failed:", error.message);
  }
};

const expiryTimer = setInterval(runOrderExpiry, 60 * 1000);
runOrderExpiry();

const shutdown = (signal) => {
  clearInterval(expiryTimer);
  console.log(`${signal} received. Closing server...`);

  server.close(() => {
    console.log("VÉLORA server closed.");
    process.exit(0);
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
