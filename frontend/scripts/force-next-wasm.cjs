const Module = require("node:module");

const nativePackages = new Set([
  "@next/swc-linux-x64-gnu",
  "@next/swc-linux-x64-musl"
]);

const originalLoad = Module._load;

Module._load = function patchedLoad(request, parent, isMain) {
  if (nativePackages.has(request)) {
    const error = new Error(`Cannot find module '${request}'`);
    error.code = "MODULE_NOT_FOUND";
    throw error;
  }

  return originalLoad.call(this, request, parent, isMain);
};
