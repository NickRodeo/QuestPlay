const express = require("express");
const router = express.Router();
const {
  createPayment,
  getAllPayments,
} = require("../controllers/paymentController");
const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

router.post("/", verifyToken, requireRole("ADMIN", "PEGAWAI"), createPayment);
router.get("/", verifyToken, requireRole("ADMIN", "PEGAWAI"), getAllPayments);

module.exports = router;
