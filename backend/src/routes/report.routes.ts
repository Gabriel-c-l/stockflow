import { Router } from "express";
import { authorize } from "../middlewares/authorize";
import * as reportController from "../controllers/report.controller";

export const reportRouter = Router();

reportRouter.use(authorize("ADMIN", "MANAGER"));
reportRouter.get("/", reportController.list);
reportRouter.post("/", reportController.create);
reportRouter.get("/:id", reportController.getById);
