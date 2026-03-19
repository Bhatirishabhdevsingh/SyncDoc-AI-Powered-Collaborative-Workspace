import type { Config } from "jest";

const config: Config = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/src/__tests__"],
  moduleFileExtensions: ["ts", "js", "json"],
  testPathIgnorePatterns: ["<rootDir>/src/__tests__/test-utils.ts"],
  clearMocks: true,
  resetMocks: false,
  restoreMocks: true
};

export default config;
