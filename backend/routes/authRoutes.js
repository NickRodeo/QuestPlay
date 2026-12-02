const express = require("express");
const router = express.Router();
const {
  register,
  login,
  getProfile,
  getMembers,
} = require("../controllers/authController");
const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

router.post("/register", register);
router.post("/login", login);
router.get("/me", verifyToken, getProfile);
router.get(
  "/members",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  getMembers
);

module.exports = router;
