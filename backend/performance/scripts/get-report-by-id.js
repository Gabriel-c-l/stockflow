import http from "k6/http";
import { check } from "k6";
import { options, getBaseUrl } from "../config/performance.config.js";
import { authHeaders, preparePerformanceRun } from "./performance-lib.js";

export { options };

export function setup() {
  const baseUrl = getBaseUrl();
  const data = preparePerformanceRun(baseUrl);
  const created = http.post(
    `${baseUrl}/reports`,
    JSON.stringify({ type: "INVENTORY_OVERVIEW" }),
    {
      headers: authHeaders(data, getBaseUrl()),
      tags: { name: "SETUP POST /reports", phase: "setup" },
    },
  );
  if (created.status !== 201) throw new Error(`Could not create setup report: HTTP ${created.status}`);
  const reportId = created.json("report.id");
  if (typeof reportId !== "string" || reportId.length === 0) throw new Error("Missing setup report ID.");
  return { ...data, reportId };
}

export default function (data) {
  const response = http.get(`${getBaseUrl()}/reports/${data.reportId}`, {
    headers: authHeaders(data, getBaseUrl()),
    tags: { name: "GET /reports/:id", phase: "measure" },
  });
  check(response, {
    "GET /reports/:id returns 200": (result) => result.status === 200,
    "GET /reports/:id returns the requested report": (result) => result.json("report.id") === data.reportId,
  });
}
