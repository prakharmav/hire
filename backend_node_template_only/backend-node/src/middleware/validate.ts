import type { RequestHandler } from "express";
import type { ZodSchema } from "zod";

export const validateBody = (schema: ZodSchema): RequestHandler => {
  return (req, _res, next) => {
    const parsed = schema.parse(req.body);
    req.body = parsed;
    next();
  };
};

export const validateParams = (schema: ZodSchema): RequestHandler => {
  return (req, _res, next) => {
    const parsed = schema.parse(req.params);
    req.params = parsed as typeof req.params;
    next();
  };
};
