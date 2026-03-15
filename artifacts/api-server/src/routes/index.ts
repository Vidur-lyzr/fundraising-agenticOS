import { Router, type IRouter } from "express";
import healthRouter from "./health";
import dashboardRouter from "./dashboard";
import investorsRouter from "./investors";
import emailsRouter from "./emails";
import agentsRouter from "./agents";
import activityRouter from "./activity";
import schedulesRouter from "./schedules";
import integrationsRouter from "./integrations";

const router: IRouter = Router();

router.use(healthRouter);
router.use(dashboardRouter);
router.use(investorsRouter);
router.use(emailsRouter);
router.use(agentsRouter);
router.use(activityRouter);
router.use(schedulesRouter);
router.use(integrationsRouter);

export default router;
