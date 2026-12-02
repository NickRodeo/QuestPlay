const express = require("express");
const router = express.Router();
const {
  getAllProducts,
  createProduct,
  updateProduct,
  createOrder,
  getOrderQueue,
  updateOrderStatus,
  getMyOrders,
} = require("../controllers/fnbController");
const { verifyToken, requireRole } = require("../middlewares/authMiddleware");
const { requireOpenShift } = require("../middlewares/shiftMiddleware");

router.get("/products", getAllProducts);
router.post("/products", verifyToken, requireRole("ADMIN"), createProduct);
router.put(
  "/products/:id",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  updateProduct
);

router.post("/orders", verifyToken, createOrder);
router.get(
  "/orders/queue",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  getOrderQueue
);
router.get("/orders/my", verifyToken, getMyOrders);
router.patch(
  "/orders/:id/status",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  requireOpenShift,
  updateOrderStatus
);

module.exports = router;
