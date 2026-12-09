

import dotenv from "dotenv";
dotenv.config();

import { createServer } from "http";

import connectDB from "./config/db.js";
import initializeSocket from "./config/socket.js";
import logger from "./config/logger.js";
import app from "./app.js";

if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is missing in .env");
}

await connectDB();

const httpServer = createServer(app);

initializeSocket(httpServer);

const API = import.meta.env.VITE_API_URL;

httpServer.listen(PORT, () => {
    logger.info(`PulseWorks AI server running on port ${PORT}`);
    console.log(`Server running on port ${PORT}`);
    console.log("Socket.IO is ready!");
});
