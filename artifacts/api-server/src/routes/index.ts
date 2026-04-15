import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import usersRouter from "./users.js";
import studentsRouter from "./students.js";
import transactionsRouter from "./transactions.js";
import dashboardRouter from "./dashboard.js";
import adminRouter from "./admin.js";
import withdrawalRequestsRouter from "./withdrawalRequests.js";
import parentRouter from "./parent.js";
import parentTopupRouter from "./parentTopup.js";
import eventsRouter from "./events.js";
import printerRouter from "./printer.js";
import monitorRouter from "./monitor.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/users", usersRouter);
router.use("/students", studentsRouter);
router.use("/transactions", transactionsRouter);
router.use("/dashboard", dashboardRouter);
router.use("/admin", adminRouter);
router.use("/withdrawal-requests", withdrawalRequestsRouter);
router.use("/parent", parentRouter);
router.use("/parent", parentTopupRouter);
router.use("/events", eventsRouter);
router.use("/printer", printerRouter);
router.use("/admin", monitorRouter);

export default router;
