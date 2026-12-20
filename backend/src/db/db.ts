import { drizzle } from "drizzle-orm/neon-serverless";

import { requireEnv } from "../lib/env.js";
import { relations } from "./schema.js";

// neon-serverless uses a WebSocket connection pool, which supports db.transaction().
// Node 22+ has a global WebSocket, so the `ws` package is not needed.
export const db = drizzle(requireEnv("DATABASE_URL"), { relations });
