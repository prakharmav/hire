import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
describe("GET /health", () => {
    it("returns ok", async () => {
        const res = await request(app).get("/health");
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.status).toBe("ok");
    });
});
