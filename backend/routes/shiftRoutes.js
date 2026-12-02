const express = require("express");
const router = express.Router();
const {
  getCurrentShift,
  openShift,
  closeShift,
  getAllShifts,
} = require("../controllers/shiftController");
const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

router.get("/", verifyToken, requireRole("ADMIN"), getAllShifts);
router.get(
  "/current",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  getCurrentShift
);
router.post("/open", verifyToken, requireRole("ADMIN", "PEGAWAI"), openShift);
router.post(
  "/:id/close",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  closeShift
);

module.exports = router;
