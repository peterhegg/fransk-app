import { defineConfig } from "vitest/config";

// DST-sensitive date tests need a zone with DST, regardless of the CI machine.
process.env.TZ = "Europe/Oslo";

export default defineConfig({
  test: { environment: "jsdom", include: ["src/**/*.test.{js,jsx}", "*.test.js", "scripts/*.test.js"], setupFiles: ["src/test-setup.js"], testTimeout: 20000,
    // Fixed here, so results do not depend on the machine's env files. LEGACY_TOKEN: VITE_APP_TOKEN goes with it.
    env: { VITE_PROXY_URL: "https://worker.test", VITE_APP_TOKEN: "legacy-test-token" } },
});
