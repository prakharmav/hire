import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8000),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(24),
  JWT_REFRESH_SECRET: z.string().min(24),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  CORS_ORIGINS: z.string().default("http://localhost:3000,http://localhost:8501"),
  MAX_FILE_SIZE_MB: z.coerce.number().positive().default(5),
  QDRANT_URL: z.string().url().default("http://localhost:6333"),
  OPENAI_API_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional()
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
export const corsOrigins = env.CORS_ORIGINS.split(",").map((origin) => origin.trim());
