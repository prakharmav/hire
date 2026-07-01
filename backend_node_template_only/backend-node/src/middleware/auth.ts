import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AppError } from "./errorHandler.js";

export type AuthUser = {
  userId: string;
  role: "recruiter" | "admin";
};

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  let token: string | undefined;

  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    token = header.slice("Bearer ".length);
  } else if (req.headers.cookie) {
    const cookies = Object.fromEntries(
      req.headers.cookie.split(";").map((c) => c.trim().split("="))
    );
    token = cookies["access_token"];
  }

  if (!token) {
    throw new AppError(401, "UNAUTHORIZED", "Missing access token");
  }

  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthUser;
    req.user = payload;
    return next();
  } catch {
    throw new AppError(401, "UNAUTHORIZED", "Invalid or expired access token");
  }
};
