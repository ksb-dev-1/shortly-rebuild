// Must be the first import: loads .env into process.env before any other
// module (db.ts, auth.ts) calls requireEnv().
import "dotenv/config";

import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";

import { auth } from "./lib/auth.js";
import { requireEnv } from "./lib/env.js";

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const isProduction = process.env.NODE_ENV === "production";

// In production the app runs behind a proxy (Render, Railway, Nginx, ...).
// This makes Express trust the X-Forwarded-* headers from that one proxy, so
// req.ip is the real client IP and req.protocol is "https".
app.set("trust proxy", 1);

// The frontend is on a different origin. `credentials: true` lets the browser
// send and receive the session cookie on cross-origin requests.
app.use(
  cors({
    origin: requireEnv("FRONTEND_URL"),
    credentials: true,
  }),
);

// better-auth handles everything under /api/auth (sign-up, sign-in, OAuth
// callbacks, sessions, ...). It MUST be mounted before express.json():
// better-auth reads the raw request body itself, and express.json() would
// consume it first, making auth requests hang.
// "{*any}" is Express 5 syntax for "match the rest of the path".
app.all("/api/auth/{*any}", toNodeHandler(auth));

// Parse JSON bodies for your own routes (after better-auth).
app.use(express.json());

// Test route: returns the logged-in user, or 401.
app.get("/api/me", async (req, res) => {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!session) {
    res.status(401).json({ error: "Not signed in" });
    return;
  }

  res.json({ user: session.user, session: session.session });
});

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

// Error handler: must be registered after all routes, and must have 4
// parameters so Express recognizes it. Express 5 also forwards errors thrown
// in async route handlers here automatically.
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Server error:", err);
  res.status(500).json({
    // Don't leak internal error details to clients in production.
    error: isProduction ? "Internal server error" : err.message,
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
