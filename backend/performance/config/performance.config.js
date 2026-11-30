
export const VU_LEVELS = [1, 5, 10, 25, 50];
export const WARMUP_DURATION_SECONDS = 30;
export const MEASUREMENT_DURATION_SECONDS = 60;

export function getBaseUrl() {
  const baseUrl = (__ENV.PERF_BASE_URL || "http://127.0.0.1:3333").trim();

  // k6 does not provide URL as a native global.
  // Validate the local API origin using a regular expression instead.
  const match = /^(https?):\/\/(localhost|127\.0\.0\.1|\[::1\])(?::(\d{1,5}))?\/?$/i.exec(baseUrl);

  if (!match) {
    throw new Error(
      "PERF_BASE_URL must be a local HTTP or HTTPS origin.",
    );
  }

  const protocol = match[1].toLowerCase();
  const hostname = match[2].toLowerCase();
  const port = match[3] || "";

  if (port && (Number(port) < 1 || Number(port) > 65535)) {
    throw new Error("PERF_BASE_URL contains an invalid port.");
  }

  return `${protocol}://${hostname}${port ? `:${port}` : ""}`;
}

export const options = {
  discardResponseBodies: false,
  summaryTrendStats: ["avg", "med", "p(50)", "p(95)", "p(99)", "max"],
  scenarios: {
    levels: {
      executor: "ramping-vus",
      startVUs: 0,
      gracefulRampDown: "10s",
      gracefulStop: "10s",
      stages: [
        { duration: "10s", target: 1 },
        { duration: "60s", target: 1 },
        { duration: "10s", target: 5 },
        { duration: "60s", target: 5 },
        { duration: "10s", target: 10 },
        { duration: "60s", target: 10 },
        { duration: "10s", target: 25 },
        { duration: "60s", target: 25 },
        { duration: "10s", target: 50 },
        { duration: "60s", target: 50 },
        { duration: "10s", target: 0 },
      ],
    },
  },
};
