#!/usr/bin/env node

const childProcess = require("node:child_process");
const fs = require("node:fs");
const Module = require("node:module");
const net = require("node:net");
const path = require("node:path");

process.chdir(path.resolve(__dirname, ".."));

function getArgValue(flagNames) {
  for (let index = 0; index < process.argv.length; index += 1) {
    const current = process.argv[index];

    if (flagNames.includes(current)) {
      return process.argv[index + 1];
    }

    for (const flagName of flagNames) {
      if (current.startsWith(`${flagName}=`)) {
        return current.slice(flagName.length + 1);
      }
    }
  }

  return undefined;
}

const shouldForceWasm =
  process.env.SYNCDOC_FORCE_WASM !== "0" &&
  process.platform === "linux" &&
  process.arch === "x64";

if (shouldForceWasm) {
  const hookPath = path.resolve(__dirname, "force-next-wasm.cjs");
  const nativePackages = new Set([
    "@next/swc-linux-x64-gnu",
    "@next/swc-linux-x64-musl"
  ]);
  const originalFork = childProcess.fork;
  const originalLoad = Module._load;

  Module._load = function patchedLoad(request, parent, isMain) {
    if (nativePackages.has(request)) {
      const error = new Error(`Cannot find module '${request}'`);
      error.code = "MODULE_NOT_FOUND";
      throw error;
    }

    return originalLoad.call(this, request, parent, isMain);
  };

  childProcess.fork = function patchedFork(modulePath, args, options) {
    if (!Array.isArray(args)) {
      options = args || {};
      args = [];
    }

    const execArgv = [...(options?.execArgv ?? process.execArgv), "-r", hookPath];

    return originalFork.call(this, modulePath, args, {
      ...options,
      execArgv
    });
  };

  try {
    require.resolve("@next/swc-wasm-nodejs/package.json");
  } catch {
    console.warn(
      "[syncdoc] Missing @next/swc-wasm-nodejs. Run `npm install --workspace frontend` before starting the frontend."
    );
  }
}

async function isPortBusy(host, port) {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();

    probe.once("error", (error) => {
      if (error && typeof error === "object" && error.code === "EADDRINUSE") {
        resolve(true);
        return;
      }

      reject(error);
    });

    probe.listen(port, host, () => {
      probe.close(() => resolve(false));
    });
  });
}

async function main() {
  const command = process.argv[2];
  const distDir = command === "dev" ? ".next/dev" : command === "start" || command === "build" ? ".next/prod" : ".next";

  process.env.SYNCDOC_NEXT_DIST_DIR = process.env.SYNCDOC_NEXT_DIST_DIR ?? distDir;

  if (command === "dev") {
    const host = getArgValue(["-H", "--hostname"]) ?? "127.0.0.1";
    const rawPort = getArgValue(["-p", "--port"]) ?? "3000";
    const port = Number(rawPort);

    if (Number.isFinite(port) && (await isPortBusy(host, port))) {
      console.error(
        `[syncdoc] Frontend dev server is already running on ${host}:${port}. Stop it before starting another instance.`
      );
      process.exit(1);
    }

    if (process.env.SYNCDOC_PRESERVE_NEXT_CACHE !== "1") {
      // Keep dev output isolated from production builds so `next build`
      // cannot invalidate an active `next dev` server by rewriting the
      // shared chunk/runtime files in the same dist directory.
      fs.rmSync(path.resolve(process.cwd(), process.env.SYNCDOC_NEXT_DIST_DIR), {
        force: true,
        recursive: true
      });
    }
  }

  require("../node_modules/next/dist/bin/next");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
