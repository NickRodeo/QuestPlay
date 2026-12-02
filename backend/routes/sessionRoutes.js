const express = require("express");
const router = express.Router();
const {
  getPublicBoard,
  startSession,
  pauseSession,
  resumeSession,
  moveSessionUnit,
  stopSession,
  getActiveSessions,
} = require("../controllers/sessionController");
const { addClient } = require("../utils/sseManager");
const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

// Publik (Tanpa Login)
router.get("/public", getPublicBoard);
router.get("/stream", addClient);

// Kasir (Admin & Pegawai)
router.get(
  "/active",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  getActiveSessions
);
router.post(
  "/start",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  startSession
);
router.post(
  "/:id/pause",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  pauseSession
);
router.post(
  "/:id/resume",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  resumeSession
);
router.post(
  "/:id/move",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  moveSessionUnit
);
router.post(
  "/:id/stop",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  stopSession
);

module.exports = router;
