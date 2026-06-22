import { createApp } from "./app.js";
import { createHttpServer, listenHttpServer } from "./http/server.js";

const appContext = createApp();
const app = await createHttpServer(appContext);

await listenHttpServer(app, appContext);

const shutdown = async () => {
  await app.close();
  appContext.close();
  process.exit(0);
};

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
