import http from "http";
import { createApp } from "./app";
import { env } from "./env";
import { createSocketServer } from "./socket";

const app = createApp();
const server = http.createServer(app);
createSocketServer(server);

server.listen(env.PORT, () => {
  console.log(`SyncDoc API listening on port ${env.PORT}`);
});
