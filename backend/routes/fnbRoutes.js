const express = require("express");
const router = express.Router();
const {
  getAllProducts,
  createProduct,
  updateProduct,
  createOrder,
  getOrderQueue,
  updateOrderStatus,
} = require("../controllers/fnbController");
const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

// Katalog Produk
router.get("/products", getAllProducts);
router.post("/products", verifyToken, requireRole("ADMIN"), createProduct);
router.put(
  "/products/:id",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  updateProduct
);

// Pesanan Jajanan
router.post("/orders", verifyToken, createOrder);
router.get(
  "/orders/queue",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  getOrderQueue
);
router.patch(
  "/orders/:id/status",
  verifyToken,
  requireRole("ADMIN", "PEGAWAI"),
  updateOrderStatus
);

module.exports = router;
