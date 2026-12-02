const express = require("express");
const router = express.Router();
const {
  getAllCategories,
  createCategory,
  updateCategory,
  getAllUnits,
  getUnitById,
  createUnit,
  updateUnit,
  updateUnitStatus,
} = require("../controllers/unitController");
const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

// Route Kategori
router.get("/categories", getAllCategories);
router.post("/categories", verifyToken, requireRole("ADMIN"), createCategory);
router.put(
  "/categories/:id",
  verifyToken,
  requireRole("ADMIN"),
  updateCategory
);

// Route Unit
router.get("/", getAllUnits);
router.get("/:id", getUnitById);
router.post("/", verifyToken, requireRole("ADMIN"), createUnit);
router.put("/:id", verifyToken, requireRole("ADMIN"), updateUnit);
router.patch(
  "/:id/status",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  updateUnitStatus
);

module.exports = router;
