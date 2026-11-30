import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import { create, getById, list } from "./controllers/report.controller";
import { ReportServiceError } from "./services/report.service";

const mocks = vi.hoisted(() => ({
  listReports: vi.fn(),
  generateReport: vi.fn(),
  getReportById: vi.fn(),
}));

vi.mock("./services/report.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./services/report.service")>();
  return {
    ...actual,
    listReports: mocks.listReports,
    generateReport: mocks.generateReport,
    getReportById: mocks.getReportById,
  };
});

const makeResponse = () => {
  const response = {
    status: vi.fn(),
    json: vi.fn(),
  };
  response.status.mockReturnValue(response);
  response.json.mockReturnValue(response);
  return response as unknown as Response & { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn> };
};

describe("Report controller", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists saved reports", async () => {
    mocks.listReports.mockResolvedValue([{ id: "report-1" }]);
    const response = makeResponse();

    await list({} as Request, response);

    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({ reports: [{ id: "report-1" }] });
  });

  it("requires an authenticated user to generate a report", async () => {
    const response = makeResponse();

    await create({ body: { type: "LOW_STOCK" } } as Request, response);

    expect(response.status).toHaveBeenCalledWith(401);
    expect(mocks.generateReport).not.toHaveBeenCalled();
  });

  it("validates and creates a report for the authenticated user", async () => {
    mocks.generateReport.mockResolvedValue({ id: "report-1" });
    const response = makeResponse();

    await create({
      authUser: { id: "user-1" },
      body: { type: "LOW_STOCK" },
    } as Request, response);

    expect(mocks.generateReport).toHaveBeenCalledWith({ type: "LOW_STOCK" }, "user-1");
    expect(response.status).toHaveBeenCalledWith(201);
    expect(response.json).toHaveBeenCalledWith({ report: { id: "report-1" } });
  });

  it("returns validation details for an invalid generation request", async () => {
    const response = makeResponse();

    await create({
      authUser: { id: "user-1" },
      body: { type: "UNKNOWN" },
    } as Request, response);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
      error: "Invalid request data.",
      details: expect.any(Array),
    }));
  });

  it("returns a saved report by ID", async () => {
    mocks.getReportById.mockResolvedValue({ id: "report-1" });
    const response = makeResponse();

    await getById({ params: { id: "00000000-0000-4000-8000-000000000001" } } as unknown as Request, response);

    expect(mocks.getReportById).toHaveBeenCalledOnce();
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({ report: { id: "report-1" } });
  });

  it("returns 404 when the saved report does not exist", async () => {
    mocks.getReportById.mockRejectedValue(new ReportServiceError("NOT_FOUND", "Report not found."));
    const response = makeResponse();

    await getById({ params: { id: "00000000-0000-4000-8000-000000000001" } } as unknown as Request, response);

    expect(response.status).toHaveBeenCalledWith(404);
    expect(response.json).toHaveBeenCalledWith({ error: "Report not found." });
  });

  it("returns 400 for an invalid report ID", async () => {
    const response = makeResponse();

    await getById({ params: { id: "invalid" } } as unknown as Request, response);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(mocks.getReportById).not.toHaveBeenCalled();
  });
});
