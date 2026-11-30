const express = require("express");
const router = express.Router();
const {
  createReservation,
  getMyReservations,
  getAllReservations,
  cancelReservation,
  checkinReservation,
} = require("../controllers/reservationController");
const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

// Member (Pelanggan)
router.post("/", verifyToken, requireRole("PELANGGAN"), createReservation);
router.get("/my", verifyToken, requireRole("PELANGGAN"), getMyReservations);

// Kasir (Admin & Pegawai)
router.get(
  "/",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  getAllReservations
);
router.post(
  "/:id/checkin",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  checkinReservation
);

// Member / Kasir (Pembatalan)
router.patch("/:id/cancel", verifyToken, cancelReservation);

module.exports = router;
