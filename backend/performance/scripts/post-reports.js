import http from "k6/http";
import { check } from "k6";
import { options as optionsBase, getBaseUrl } from "../config/performance.config.js";
import { authHeaders, preparePerformanceRun } from "./performance-lib.js";

// Report creation persists a JSON snapshot, so keep this write scenario lower
// than the general read/movement profile to avoid unbounded test-data growth.
export const options = {
  ...optionsBase,
  scenarios: {
    report_generation: {
      executor: "constant-arrival-rate",
      rate: 1,
      timeUnit: "1s",
      duration: "60s",
      preAllocatedVUs: 2,
      maxVUs: 5,
      gracefulStop: "10s",
    },
  },
};

export function setup() {
  return preparePerformanceRun(getBaseUrl());
}

export default function (data) {
  const reportType = (__ENV.PERF_REPORT_TYPE || "INVENTORY_OVERVIEW").trim();
  if (!["INVENTORY_OVERVIEW", "MOVEMENT_HISTORY", "LOW_STOCK"].includes(reportType)) {
    throw new Error("PERF_REPORT_TYPE must be INVENTORY_OVERVIEW, MOVEMENT_HISTORY or LOW_STOCK.");
  }
  const response = http.post(
    `${getBaseUrl()}/reports`,
    JSON.stringify({ type: reportType }),
    {
      headers: authHeaders(data, getBaseUrl()),
      tags: { name: "POST /reports", report_type: reportType, phase: "measure" },
    },
  );
  check(response, {
    "POST /reports returns 201": (result) => result.status === 201,
    "POST /reports returns a persisted report ID": (result) => typeof result.json("report.id") === "string",
    "POST /reports returns the requested type": (result) => result.json("report.type") === reportType,
  });
}
