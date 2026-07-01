import { Router } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { loginSchema } from "./auth.schema.js";
import { validateBody } from "../../middleware/validate.js";
import { AppError } from "../../middleware/errorHandler.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const usersPath = path.resolve(__dirname, "../../data/users.json");

export const authRouter = Router();

const getUsers = (): any[] => {
  try {
    if (!fs.existsSync(usersPath)) {
      return [];
    }
    const data = fs.readFileSync(usersPath, "utf-8");
    return JSON.parse(data);
  } catch (e) {
    console.error("Failed to read users.json:", e);
    return [];
  }
};

authRouter.post("/login", validateBody(loginSchema), (req, res) => {
  const { email, password } = req.body;
  const users = getUsers();
  const user = users.find((u) => u.email.toLowerCase() === email.toLowerCase());

  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "Invalid email or password");
  }

  const isMatch = bcrypt.compareSync(password, user.password);
  if (!isMatch) {
    throw new AppError(401, "UNAUTHORIZED", "Invalid email or password");
  }

  // Generate JWT
  const payload = {
    userId: user.id,
    role: "recruiter"
  };

  const token = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as any
  });

  // Set access token cookie
  const isProd = env.NODE_ENV === "production";
  res.setHeader(
    "Set-Cookie",
    `access_token=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${15 * 60}; ${isProd ? "Secure;" : ""}`
  );

  return res.json({
    success: true,
    data: {
      user: {
        id: user.id,
        email: user.email,
        role: "recruiter"
      }
    }
  });
});

authRouter.post("/logout", (req, res) => {
  res.setHeader(
    "Set-Cookie",
    "access_token=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0"
  );

  return res.json({
    success: true
  });
});
