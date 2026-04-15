import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { recordRequest } from "./lib/metrics.js";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

app.use(cors());

// Parse JSON bodies — also handles requests where Content-Type is missing/wrong
app.use(express.json({ type: "*/*" }));
app.use(express.urlencoded({ extended: true }));

// Fallback: if body didn't parse (e.g. came in as plain text), try manually
app.use((req: Request, _res: Response, next: NextFunction) => {
  if (req.body === undefined && (req.method === "POST" || req.method === "PUT" || req.method === "PATCH")) {
    let raw = "";
    req.on("data", (chunk) => { raw += chunk.toString(); });
    req.on("end", () => {
      if (raw) {
        try {
          req.body = JSON.parse(raw);
        } catch {
          req.body = {};
        }
      } else {
        req.body = {};
      }
      next();
    });
  } else {
    next();
  }
});

// Record every request for monitoring metrics
app.use((req: Request, res: Response, next: NextFunction) => {
  res.on("finish", () => {
    recordRequest(res.statusCode >= 500);
  });
  next();
});

app.use("/api", router);

export default app;
