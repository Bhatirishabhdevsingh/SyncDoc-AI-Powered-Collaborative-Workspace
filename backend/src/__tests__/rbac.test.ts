import request from "supertest";
import { signAccessToken } from "../lib/auth";
import { prismaMock, resetPrismaMock } from "./test-utils";

jest.mock("../lib/prisma", () => ({
  prisma: require("./test-utils").prismaMock
}));

jest.mock("../socket", () => ({
  getIO: () => null
}));

import { createApp } from "../app";

function authHeader(userId: string, email: string) {
  return `Bearer ${signAccessToken({ id: userId, email })}`;
}

describe("rbac enforcement", () => {
  const app = createApp();

  beforeEach(() => {
    resetPrismaMock();
  });

  it("returns 403 when a viewer tries to patch a document", async () => {
    prismaMock.documentUser.findUnique.mockResolvedValue({
      role: "VIEWER"
    });

    const response = await request(app)
      .patch("/api/documents/doc-1")
      .set("Authorization", authHeader("viewer-1", "viewer@example.com"))
      .send({ content: "next" });

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      error: "Forbidden",
      message: "Insufficient permissions"
    });
  });

  it("returns 403 when an editor tries to delete a document", async () => {
    prismaMock.documentUser.findUnique.mockResolvedValue({
      role: "EDITOR"
    });

    const response = await request(app)
      .delete("/api/documents/doc-1")
      .set("Authorization", authHeader("editor-1", "editor@example.com"));

    expect(response.status).toBe(403);
    expect(response.body).toEqual({
      error: "Forbidden",
      message: "Insufficient permissions"
    });
  });

  it("allows an owner to update and delete a document", async () => {
    prismaMock.documentUser.findUnique.mockResolvedValue({
      role: "OWNER"
    });
    prismaMock.document.update.mockResolvedValue({
      id: "doc-1",
      title: "Updated",
      content: "hello"
    });
    prismaMock.document.delete.mockResolvedValue({
      id: "doc-1"
    });

    const patchResponse = await request(app)
      .patch("/api/documents/doc-1")
      .set("Authorization", authHeader("owner-1", "owner@example.com"))
      .send({ title: "Updated" });

    const deleteResponse = await request(app)
      .delete("/api/documents/doc-1")
      .set("Authorization", authHeader("owner-1", "owner@example.com"));

    expect(patchResponse.status).toBe(200);
    expect(deleteResponse.status).toBe(200);
  });
});
