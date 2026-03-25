import { Request, Response, NextFunction } from "express";
import { validateSession } from "../lib/auth.js";

export interface AuthRequest extends Request {
  userId?: number;
  userRole?: string;
}

export function requireAuth(roles?: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: "Unauthorized", message: "No token provided" });
      return;
    }
    const token = authHeader.slice(7);
    const session = validateSession(token);
    if (!session) {
      res.status(401).json({ error: "Unauthorized", message: "Invalid or expired token" });
      return;
    }
    if (roles && !roles.includes(session.role)) {
      res.status(403).json({ error: "Forbidden", message: "Insufficient permissions" });
      return;
    }
    req.userId = session.userId;
    req.userRole = session.role;
    next();
  };
}
