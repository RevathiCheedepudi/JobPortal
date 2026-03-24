import express from "express";
import { getMyNotifications } from "../controllers/notificationController.js";
import { isAuthenticated } from "../middlewares/auth.js";

const router = express.Router();

router.get("/getall", isAuthenticated, getMyNotifications);

export default router;