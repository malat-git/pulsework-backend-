
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Message from "../models/Message.js";
import { setIO } from "./socketStore.js";

const initializeSocket = (httpServer) => {

  const allowedOrigins = [
    "http://localhost:5173",
    process.env.FRONTEND_URL
  ].filter(Boolean);

  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      methods: ["GET", "POST"],
      credentials: true
    }
  });

  setIO(io);

  io.use(async (socket, next) => {
    try {
      const cookieHeader = socket.handshake.headers.cookie || "";

      const tokenFromCookie = cookieHeader
        .split("; ")
        .find((cookie) => cookie.startsWith("token="))
        ?.split("=")[1];

      const token = socket.handshake.auth?.token || tokenFromCookie;

      if (!token) {
        return next(new Error("Authentication required"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const user = await User.findById(decoded.id).select("-password");

      if (!user || !user.isActive) {
        return next(new Error("User not found or inactive"));
      }

      socket.user = user;
      next();

    } catch (error) {
      next(new Error("Invalid or expired socket token"));
    }
  });

  io.on("connection", (socket) => {

    const userId = socket.user._id.toString();

    socket.join(userId);

    console.log(`${socket.user.name} connected to Socket.IO`);

    socket.broadcast.emit("user:online", {
      userId,
      name: socket.user.name
    });

    socket.on("private_message", async (data, callback) => {
      try {
        const { receiverId, message } = data || {};

        if (
          !receiverId ||
          !/^[0-9a-fA-F]{24}$/.test(receiverId) ||
          typeof message !== "string" ||
          !message.trim() ||
          message.trim().length > 2000
        ) {
          return callback?.({
            success: false,
            message: "Invalid receiver or message"
          });
        }

        if (receiverId === userId) {
          return callback?.({
            success: false,
            message: "You cannot message yourself"
          });
        }

        const receiver = await User.findById(receiverId);

        if (!receiver || !receiver.isActive) {
          return callback?.({
            success: false,
            message: "Receiver not found or inactive"
          });
        }

        const savedMessage = await Message.create({
          sender: userId,
          receiver: receiverId,
          message: message.trim()
        });

        const populatedMessage = await Message.findById(savedMessage._id)
          .populate("sender", "name email")
          .populate("receiver", "name email");

        io.to(receiverId).emit("private_message", populatedMessage);

        callback?.({
          success: true,
          message: "Message sent successfully",
          data: populatedMessage
        });

      } catch (error) {
        console.error("Private message error:", error);

        callback?.({
          success: false,
          message: "Unable to send message"
        });
      }
    });

    socket.on("disconnect", () => {
      console.log(`${socket.user.name} disconnected`);
      socket.broadcast.emit("user:offline", { userId });
    });

  });

  return io;
};

export default initializeSocket;
