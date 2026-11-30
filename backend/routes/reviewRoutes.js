const express = require("express");
const router = express.Router();
const {
  createReview,
  getUnitReviews,
  getMySessionHistory,
} = require("../controllers/reviewController");
const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

router.get("/unit/:unitId", getUnitReviews);
router.get(
  "/my-sessions",
  verifyToken,
  requireRole("PELANGGAN"),
  getMySessionHistory
);
router.post("/", verifyToken, requireRole("PELANGGAN"), createReview);

module.exports = router;
