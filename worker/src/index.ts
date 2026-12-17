import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Env } from "./types";
import projects from "./routes/projects";
import generation from "./routes/generation";
import chat from "./routes/chat";
import { rateLimitMiddleware } from "./middleware/rate-limit";

const app = new Hono<{ Bindings: Env }>();

app.use(
  "/*",
  cors({
    origin: (origin, context) =>
      origin === (context.env.FRONTEND_URL || "http://localhost:3000")
        ? origin
        : null,
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
  })
);

app.use("/api/*", rateLimitMiddleware());

app.get("/", (context) =>
  context.json({ name: "DevSphere Worker", status: "running" })
);
app.get("/health", (context) => context.json({ status: "ok" }));

// Application API routes (authenticated)
app.route("/api/projects", projects);
app.route("/api/generate", generation);
app.route("/api/chat", chat);

export default app;

