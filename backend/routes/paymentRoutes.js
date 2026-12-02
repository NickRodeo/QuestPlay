const express = require("express");
const router = express.Router();
const {
  createPayment,
  getAllPayments,
} = require("../controllers/paymentController");
const { verifyToken, requireRole } = require("../middlewares/authMiddleware");
const { requireOpenShift } = require("../middlewares/shiftMiddleware");

router.post(
  "/",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  requireOpenShift,
  createPayment
);
router.get("/", verifyToken, requireRole("ADMIN", "PEGAWAI"), getAllPayments);

module.exports = router;
