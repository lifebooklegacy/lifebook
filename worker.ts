// @ts-ignore — provided by Cloudflare Workers runtime (nodejs_compat)
import { httpServerHandler } from "cloudflare:node";
import { createServer } from "node:http";
import app from "./server";

const server = createServer(app);
export default httpServerHandler(server);
