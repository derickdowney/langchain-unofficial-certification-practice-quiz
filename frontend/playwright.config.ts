import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const API_URL = "http://127.0.0.1:8001";
const APP_URL = "http://127.0.0.1:4173";
// To a browser, this is another site than the app, as the real WorkOS is.
const WORKOS_URL = "http://localhost:8002";
// The API gets the questions as a file, after the same steps as in a deploy (ci.yml).
const BANK_FILE = join(tmpdir(), "quiz-e2e-question-bank.json");
const ci = Boolean(process.env.CI);

// Run with `make e2e`, which first creates an empty quiz_e2e database.
export default defineConfig({
  testDir: "e2e",
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: ci ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: APP_URL, trace: "retain-on-failure" },
  // `make e2e` runs one of them: Chromium, or the one in `browser=`.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  // The ports differ from the dev servers', so both can run at once. The values here win over the
  // .env files. So the tests never send traces with a real key, and never talk to the real WorkOS.
  webServer: [
    {
      command: "npx workos-emulate --port 8002 --interactive",
      url: `${WORKOS_URL}/health`,
      env: { WORKOS_EMULATE_DISABLE_UPDATE_CHECK: "1" },
    },
    {
      cwd: "../backend",
      command: [
        "uv run alembic upgrade head",
        "uv run python -m bootstrap.cli import-questions --content-dir ../frontend/e2e/content",
        'uv run python -m bootstrap.cli get-question-bank > "$BANK_FILE"',
        "uv run uvicorn bootstrap.web:app --port 8001",
      ].join(" && "),
      url: `${API_URL}/api/health`,
      env: {
        APP_ENV: "test",
        DATABASE_URL: "postgresql+psycopg://quiz:quiz@localhost:5432/quiz_e2e",
        BANK_FILE,
        OTEL_EXPORTER_OTLP_ENDPOINT: "",
        WORKOS_BASE_URL: WORKOS_URL,
        WORKOS_API_KEY: "sk_test_default",
        WORKOS_CLIENT_ID: "client_emulator",
        // It protects nothing, so it can be public.
        WORKOS_COOKIE_PASSWORD: `${"A".repeat(43)}=`,
        WORKOS_REDIRECT_URI: `${APP_URL}/api/sign-in/callback`,
      },
    },
    {
      command:
        "npm run build && npx vite preview --host 127.0.0.1 --port 4173 --strictPort",
      url: APP_URL,
      env: { API_URL, VITE_HONEYCOMB_API_KEY: "" },
    },
  ],
});
