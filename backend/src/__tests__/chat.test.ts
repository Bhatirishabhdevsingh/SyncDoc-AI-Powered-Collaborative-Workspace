import request from "supertest";
import { signAccessToken } from "../lib/auth";
import { ioEmitMock, prismaMock, resetPrismaMock } from "./test-utils";

jest.mock("../lib/prisma", () => ({
  prisma: require("./test-utils").prismaMock
}));

jest.mock("../socket", () => ({
  getIO: () => ({
    to: () => ({
      emit: require("./test-utils").ioEmitMock
    })
  })
}));

import { createApp } from "../app";

function authHeader(userId: string, email: string) {
  return `Bearer ${signAccessToken({ id: userId, email })}`;
}

describe("chat routes", () => {
  const app = createApp();

  beforeEach(() => {
    resetPrismaMock();
  });

  it("returns 403 when a viewer tries to post a message", async () => {
    prismaMock.documentUser.findUnique.mockResolvedValue({
      role: "VIEWER"
    });

    const response = await request(app)
      .post("/api/documents/doc-1/messages")
      .set("Authorization", authHeader("viewer-1", "viewer@example.com"))
      .send({ content: "Hello" });

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      error: "Forbidden",
      message: "Insufficient permissions"
    });
  });

  it("allows an editor to post a message", async () => {
    prismaMock.documentUser.findUnique.mockResolvedValue({
      role: "EDITOR"
    });
    prismaMock.message.create.mockResolvedValue({
      id: "msg-1",
      content: "Hello team",
      fileUrl: null,
      fileName: null,
      createdAt: new Date("2026-03-18T14:00:00.000Z"),
      sender: {
        id: "editor-1",
        name: "Editor User",
        email: "editor@example.com"
      }
    });

    const response = await request(app)
      .post("/api/documents/doc-1/messages")
      .set("Authorization", authHeader("editor-1", "editor@example.com"))
      .send({ content: "Hello team" });

    expect(response.status).toBe(201);
    expect(response.body.content).toBe("Hello team");
    expect(ioEmitMock).toHaveBeenCalled();
  });
});
