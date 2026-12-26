
import app from "./app.js";
import { env } from "./config/env.js";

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

const shutdown = (signal) => {
  console.log(`${signal} received. Closing server...`);

  server.close(() => {
    console.log("VÉLORA server closed.");
    process.exit(0);
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
