import request from "supertest";
import bcrypt from "bcryptjs";
import { prismaMock, resetPrismaMock } from "./test-utils";

jest.mock("../lib/prisma", () => ({
  prisma: require("./test-utils").prismaMock
}));

jest.mock("../socket", () => ({
  getIO: () => null
}));

import { createApp } from "../app";

describe("auth routes", () => {
  const app = createApp();

  beforeEach(() => {
    resetPrismaMock();
  });

  it("registers a user and returns tokens", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockResolvedValue({
      id: "user-1",
      name: "Test User",
      email: "test@example.com"
    });
    prismaMock.refreshToken.create.mockResolvedValue({
      id: "refresh-1"
    });

    const response = await request(app).post("/api/auth/register").send({
      name: "Test User",
      email: "test@example.com",
      password: "password123"
    });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe("test@example.com");
    expect(response.body.accessToken).toBeTruthy();
    expect(response.headers["set-cookie"]).toBeDefined();
  });

  it("rejects login with a wrong password", async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: "user-1",
      name: "Test User",
      email: "test@example.com",
      passwordHash: await bcrypt.hash("correct-password", 12)
    });

    const response = await request(app).post("/api/auth/login").send({
      email: "test@example.com",
      password: "wrong-password"
    });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid credentials");
  });

  it("blocks protected routes without a token", async () => {
    const response = await request(app).get("/api/auth/me");

    expect(response.status).toBe(401);
    expect(response.body.error).toBe("Unauthorized");
  });
});
