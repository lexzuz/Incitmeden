import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import premiumRouter from "./premium.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(premiumRouter);

export default router;
