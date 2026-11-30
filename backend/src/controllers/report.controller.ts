import type { Request, Response } from "express";
import { ZodError } from "zod";
import { generateReport, getReportById, listReports, ReportServiceError } from "../services/report.service";
import { createReportSchema, reportIdSchema } from "../types/report";

const invalid = (response: Response, error: ZodError) =>
  response.status(400).json({ error: "Invalid request data.", details: error.issues });

export const list = async (_request: Request, response: Response) =>
  response.status(200).json({ reports: await listReports() });

export const create = async (request: Request, response: Response) => {
  if (!request.authUser) return response.status(401).json({ error: "Authentication required." });
  try {
    const report = await generateReport(createReportSchema.parse(request.body), request.authUser.id);
    return response.status(201).json({ report });
  } catch (error) {
    if (error instanceof ZodError) return invalid(response, error);
    throw error;
  }
};

export const getById = async (request: Request, response: Response) => {
  try {
    const id = reportIdSchema.parse(request.params.id);
    return response.status(200).json({ report: await getReportById(id) });
  } catch (error) {
    if (error instanceof ZodError) return invalid(response, error);
    if (error instanceof ReportServiceError) return response.status(404).json({ error: error.message });
    throw error;
  }
};
