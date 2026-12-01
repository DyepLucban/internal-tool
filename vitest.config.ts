import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    exclude: ["supabase/**", "dist/**", "node_modules/**"],
  },
});
