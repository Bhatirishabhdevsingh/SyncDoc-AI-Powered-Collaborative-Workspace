import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { env } from "./env";
import { authRouter } from "./routes/auth";
import { aiRouter } from "./routes/ai";
import { chatRouter } from "./routes/chat";
import { documentsRouter } from "./routes/documents";
import { healthRouter } from "./routes/health";

function normalizeOrigin(value: string) {
  return new URL(value).origin;
}

function getAllowedOrigins() {
  const origins = new Set(
    [env.FRONTEND_URL, ...env.FRONTEND_URLS].map((origin) => normalizeOrigin(origin))
  );

  if (env.NODE_ENV !== "production") {
    const frontendUrl = new URL(normalizeOrigin(env.FRONTEND_URL));
    const alternateHost =
      frontendUrl.hostname === "localhost"
        ? "127.0.0.1"
        : frontendUrl.hostname === "127.0.0.1"
          ? "localhost"
          : null;

    if (alternateHost) {
      origins.add(
        `${frontendUrl.protocol}//${alternateHost}${frontendUrl.port ? `:${frontendUrl.port}` : ""}`
      );
    }
  }

  return origins;
}

export function createApp() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }

        return callback(new Error(`CORS origin not allowed: ${origin}`));
      },
      credentials: true
    })
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(cookieParser());

  app.get("/", (_req, res) => {
    res.json({ name: "SyncDoc API" });
  });

  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/documents", documentsRouter);
  app.use("/api/documents/:id", chatRouter);
  app.use("/api/documents/:id", aiRouter);

  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error?.name === "ZodError") {
      return res.status(400).json({
        error: "Bad Request",
        message: "Validation failed",
        details: error.errors
      });
    }

    if (error?.name === "PrismaClientInitializationError") {
      console.error("Database initialization error:", error.message);
      return res.status(503).json({
        error: "Service Unavailable",
        message: "Database unavailable. Start PostgreSQL and try again."
      });
    }

    if (error?.name === "PrismaClientKnownRequestError" && error?.code === "P2021") {
      console.error("Database schema error:", error.message);
      return res.status(503).json({
        error: "Service Unavailable",
        message: "Database schema is missing. Run the Prisma setup and try again."
      });
    }

    console.error(error);
    return res
      .status(500)
      .json({ error: "Internal Server Error", message: "Something went wrong" });
  };

  app.use(errorHandler);

  return app;
}
