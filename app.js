
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";

import logger from "./config/logger.js";

import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import assignmentRoutes from "./routes/assignmentRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import activityRoutes from "./routes/activityRoutes.js";

import authMiddleware from "./middleware/authMiddleware.js";

const app = express();

// ALLOWED FRONTEND ORIGINS
const allowedOrigins = [
    "http://localhost:5173",
    process.env.FRONTEND_URL
].filter(Boolean);

// SECURITY MIDDLEWARE
app.use(helmet());

// CORS CONFIGURATION
app.use(cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
}));

app.use(express.json());
app.use(cookieParser());

// GLOBAL API RATE LIMIT
const globalApiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 200,
    message: {
        success: false,
        message: "Too many API requests. Please try again later."
    },
    standardHeaders: true,
    legacyHeaders: false
});

app.use("/api", globalApiLimiter);

// WINSTON REQUEST LOGGER
app.use((req, res, next) => {
    const startTime = Date.now();

    res.on("finish", () => {
        logger.info("API Request", {
            method: req.method,
            endpoint: req.path,
            statusCode: res.statusCode,
            duration: `${Date.now() - startTime}ms`
        });
    });

    next();
});

// HOME ROUTE
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "PulseWorks AI Backend is Running!"
    });
});

// AUTH ROUTES
app.use("/api/auth", authRoutes);

app.get("/api/auth/profile", authMiddleware, (req, res) => {
    res.status(200).json({
        success: true,
        message: "Protected route accessed successfully",
        user: req.user
    });
});

// APPLICATION ROUTES
app.use("/api/users", userRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/assignments", assignmentRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/activity", activityRoutes);

// UNKNOWN ROUTE HANDLER
app.use((req, res) => {
    logger.warn("Route not found", {
        method: req.method,
        endpoint: req.path
    });

    res.status(404).json({
        success: false,
        message: "API route not found"
    });
});

// CENTRAL ERROR HANDLER
app.use((error, req, res, next) => {
    logger.error("Server Error", {
        message: error.message,
        method: req.method,
        endpoint: req.path,
        stack: error.stack
    });

    if (res.headersSent) {
        return next(error);
    }

    res.status(error.statusCode || 500).json({
        success: false,
        message: "Internal server error"
    });
});

export default app;


