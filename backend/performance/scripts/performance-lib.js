import http from "k6/http";
import { check, sleep } from "k6";

// Load the performance registry during the k6 init stage.
const performanceRunData = JSON.parse(
  open("../results/performance-run.json"),
);

export function loadRunData() {
  const data = performanceRunData;
  const expectedRunId = __ENV.PERF_RUN_ID;

  if (!expectedRunId) {
    throw new Error("PERF_RUN_ID must identify the prepared performance run.");
  }

  if (data.runId !== expectedRunId) {
    throw new Error("PERF_RUN_ID does not match the performance registry.");
  }

  if (typeof data.performanceEmail !== "string" || data.performanceEmail !== `perf-${expectedRunId}@stockflow.invalid`) {
    throw new Error("The performance registry does not contain the dedicated test account.");
  }

  if (!data.prefix.startsWith(`PERF-${expectedRunId}-`)) {
    throw new Error("Performance registry prefix validation failed.");
  }

  return data;
}

export function warmup(baseUrl) {
  for (let second = 0; second < 30; second += 1) {
    http.get(`${baseUrl}/health`, {
      tags: { name: "SETUP /health", phase: "setup" },
    });
    sleep(1);
  }
}

export function randomItem(items) {
  if (!items || items.length === 0) {
    throw new Error("The performance registry has no prepared IDs.");
  }

  return items[Math.floor(Math.random() * items.length)];
}

export function loginPerformanceUser(baseUrl, data) {
  const password = __ENV.PERF_PASSWORD || "";
  if (!password || password.length < 12) {
    throw new Error("PERF_PASSWORD must contain at least 12 characters for the isolated performance user.");
  }

  const response = http.post(
    `${baseUrl}/auth/login`,
    JSON.stringify({ email: data.performanceEmail, password }),
    {
      headers: {
        "Content-Type": "application/json",
        Origin: baseUrl,
      },
      tags: { name: "SETUP /auth/login", phase: "setup" },
    },
  );

  const loginOk = check(response, {
    "performance user login returns 200": (result) => result.status === 200,
  });
  if (!loginOk) {
    throw new Error(`Performance user login failed with HTTP ${response.status}. Check PERF_PASSWORD and the isolated test database.`);
  }

  const setCookie = response.headers["Set-Cookie"] || response.headers["set-cookie"];
  const match = String(setCookie || "").match(/(?:^|[,;]\s*)stockflow_session=([^;]+)/);
  if (!match?.[1]) {
    throw new Error("The login response did not include the StockFlow session cookie.");
  }

  return `stockflow_session=${match[1]}`;
}

export function authHeaders(data, baseUrl) {
  if (!data.authCookie) throw new Error("The performance session cookie is missing.");
  return {
    Cookie: data.authCookie,
    Origin: baseUrl || __ENV.PERF_BASE_URL || "http://127.0.0.1:3333",
    "Content-Type": "application/json",
  };
}

export function preparePerformanceRun(baseUrl) {
  const data = loadRunData();
  warmup(baseUrl);
  const authCookie = loginPerformanceUser(baseUrl, data);
  return { ...data, authCookie };
}

export function postStockMovement(baseUrl, data, type) {
  const productId = randomItem(data.movementIds);
  const response = http.post(
    `${baseUrl}/stock-movements`,
    JSON.stringify({ productId, type, quantity: 1 }),
    {
      headers: authHeaders(data, baseUrl),
      tags: { name: `POST /stock-movements (${type})`, phase: "measure" },
    },
  );

  check(response, {
    [`POST ${type} returns 201`]: (result) => result.status === 201,
  });
}
