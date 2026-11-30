import http from "k6/http";
import { check } from "k6";
import { options, getBaseUrl } from "../config/performance.config.js";
import { authHeaders, preparePerformanceRun } from "./performance-lib.js";

export { options };

export function setup() {
  const baseUrl = getBaseUrl();
  const data = preparePerformanceRun(baseUrl);
  const response = http.post(
    `${baseUrl}/reports`,
    JSON.stringify({ type: "INVENTORY_OVERVIEW" }),
    {
      headers: authHeaders(data, getBaseUrl()),
      tags: { name: "SETUP POST /reports", phase: "setup" },
    },
  );
  if (!check(response, { "setup report created": (result) => result.status === 201 })) {
    throw new Error(`Could not create setup report: HTTP ${response.status}`);
  }
  const reportId = response.json("report.id");
  if (typeof reportId !== "string" || reportId.length === 0) {
    throw new Error("The setup report response did not contain report.id.");
  }
  return { ...data, reportId };
}

export default function (data) {
  const response = http.get(`${getBaseUrl()}/reports`, {
    headers: authHeaders(data, getBaseUrl()),
    tags: { name: "GET /reports", phase: "measure" },
  });
  check(response, {
    "GET /reports returns 200": (result) => result.status === 200,
    "GET /reports returns a reports array": (result) => Array.isArray(result.json("reports")),
  });
}
