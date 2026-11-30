import http from "k6/http";
import { check } from "k6";
import { options, getBaseUrl } from "../config/performance.config.js";
import { authHeaders, preparePerformanceRun, randomItem } from "./performance-lib.js";

export { options };

export function setup() {
  return preparePerformanceRun(getBaseUrl());
}

export default function (data) {
  const productId = randomItem(data.queryIds);
  const response = http.get(`${getBaseUrl()}/products/${productId}`, { headers: authHeaders(data, getBaseUrl()), tags: { name: "GET /products/:id", phase: "measure" } });

  check(response, {
    "GET /products/:id returns 200": (result) => result.status === 200,
  });
}
