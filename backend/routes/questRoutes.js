const express = require("express");
const router = express.Router();
const {
  getMyQuests,
  getMemberAvailableClaims,
  verifyRewardCode,
  claimRewardCode,
} = require("../controllers/questController");
const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

router.get("/my", verifyToken, requireRole("PELANGGAN"), getMyQuests);
router.get(
  "/member/:memberId/available",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  getMemberAvailableClaims
);
router.post(
  "/verify-code",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  verifyRewardCode
);
router.post(
  "/claim-code",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  claimRewardCode
);

module.exports = router;
