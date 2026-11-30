const prisma = require("../config/db");

// ==========================================
// 1. KATALOG PRODUK JAJANAN
// ==========================================

// GET /api/fnb/products (Publik)
const getAllProducts = async (req, res) => {
  try {
    const { kategori, availableOnly } = req.query;
    const whereClause = {};

    if (kategori) whereClause.kategori = kategori;
    if (availableOnly === "true") {
      whereClause.stok = { gt: 0 };
    }

    const products = await prisma.product.findMany({
      where: whereClause,
      orderBy: [{ kategori: "asc" }, { nama: "asc" }],
    });

    res.status(200).json({ success: true, data: products });
  } catch (error) {
    console.error("Get products error:", error);
    res
      .status(500)
      .json({ success: false, message: "Gagal memuat katalog produk." });
  }
};

// POST /api/fnb/products (Admin Only)
const createProduct = async (req, res) => {
  try {
    const { nama, kategori, harga, stok, foto } = req.body;

    if (!nama || harga === undefined) {
      return res.status(400).json({
        success: false,
        message: "Nama produk dan harga wajib diisi.",
      });
    }

    const product = await prisma.product.create({
      data: {
        nama,
        kategori: kategori || "SNACK",
        harga: Number(harga),
        stok: stok !== undefined ? Number(stok) : 0,
        foto: foto || null,
      },
    });

    res.status(201).json({
      success: true,
      message: `Produk ${product.nama} berhasil ditambahkan.`,
      data: product,
    });
  } catch (error) {
    console.error("Create product error:", error);
    res
      .status(500)
      .json({ success: false, message: "Gagal menambahkan produk." });
  }
};

// PUT /api/fnb/products/:id (Admin & Pegawai - Update Harga / Restock)
const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const { nama, kategori, harga, stok, foto } = req.body;

    const updated = await prisma.product.update({
      where: { id: Number(id) },
      data: {
        ...(nama && { nama }),
        ...(kategori && { kategori }),
        ...(harga !== undefined && { harga: Number(harga) }),
        ...(stok !== undefined && { stok: Number(stok) }),
        ...(foto !== undefined && { foto }),
      },
    });

    res.status(200).json({
      success: true,
      message: `Produk ${updated.nama} berhasil diperbarui.`,
      data: updated,
    });
  } catch (error) {
    console.error("Update product error:", error);
    res
      .status(500)
      .json({ success: false, message: "Gagal memperbarui produk." });
  }
};

// ==========================================
// 2. PESANAN JAJANAN (POS & MEMBER ORDER)
// ==========================================

// POST /api/fnb/orders (Semua Role Login: Kasir Walk-in / Member Sesi)
const createOrder = async (req, res) => {
  try {
    const { sessionId, unitKode, items } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Daftar item pesanan tidak boleh kosong.",
      });
    }

    const order = await prisma.$transaction(async (tx) => {
      // Validasi sesi jika order digabung ke billing unit
      let targetSession = null;
      if (sessionId) {
        targetSession = await tx.rentalSession.findUnique({
          where: { id: Number(sessionId) },
          include: { unit: true },
        });
        if (
          !targetSession ||
          !["RUNNING", "PAUSED"].includes(targetSession.status)
        ) {
          throw new Error("Sesi rental tidak ditemukan atau sudah selesai.");
        }
      }

      let totalOrder = 0;
      const orderItemsData = [];

      for (const item of items) {
        const qty = Number(item.qty);
        if (!item.productId || qty <= 0) {
          throw new Error("Format item pesanan tidak valid.");
        }

        const product = await tx.product.findUnique({
          where: { id: Number(item.productId) },
        });

        if (!product) {
          throw new Error(`Produk ID ${item.productId} tidak ditemukan.`);
        }
        if (product.stok < qty) {
          throw new Error(
            `Stok ${product.nama} tidak mencukupi (tersisa ${product.stok}).`
          );
        }

        const subtotal = product.harga * qty;
        totalOrder += subtotal;

        orderItemsData.push({
          productId: product.id,
          qty,
          hargaSatuan: product.harga,
          subtotal,
        });

        // Kurangi stok produk
        await tx.product.update({
          where: { id: product.id },
          data: {
            stok: product.stok - qty,
          },
        });
      }

      // Jika digabung ke sesi aktif, langsung masuk antrian dapur (QUEUED) & dibayar saat checkout sesi
      const initialStatus = targetSession ? "QUEUED" : "PENDING_PAYMENT";

      return tx.foodOrder.create({
        data: {
          sessionId: targetSession ? targetSession.id : null,
          customerId:
            userRole === "PELANGGAN"
              ? userId
              : targetSession?.customerId || null,
          staffId: ["ADMIN", "PEGAWAI"].includes(userRole) ? userId : null,
          unitKode: targetSession ? targetSession.unit.kode : unitKode || null,
          total: totalOrder,
          paymentStatus: "PENDING",
          status: initialStatus,
          items: {
            create: orderItemsData,
          },
        },
        include: {
          session: { include: { unit: true } },
          items: { include: { product: true } },
        },
      });
    });

    res.status(201).json({
      success: true,
      message: "Pesanan jajanan berhasil dibuat.",
      data: order,
    });
  } catch (error) {
    console.error("Create order error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
};

// GET /api/fnb/orders/queue (Kasir & Admin - Antrian Pesanan Aktif)
const getOrderQueue = async (req, res) => {
  try {
    const orders = await prisma.foodOrder.findMany({
      where: {
        status: { in: ["PENDING_PAYMENT", "QUEUED", "PREPARING"] },
      },
      include: {
        session: { include: { unit: true } },
        customer: { select: { id: true, name: true, memberCode: true } },
        items: { include: { product: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    res.status(200).json({ success: true, data: orders });
  } catch (error) {
    console.error("Get order queue error:", error);
    res
      .status(500)
      .json({ success: false, message: "Gagal memuat antrian pesanan." });
  }
};

// PATCH /api/fnb/orders/:id/status (Kasir & Admin - Proses / Antar / Batal)
const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const allowedStatuses = ["QUEUED", "PREPARING", "COMPLETED", "CANCELLED"];
    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message:
          "Status hanya boleh QUEUED, PREPARING, COMPLETED, atau CANCELLED.",
      });
    }

    const order = await prisma.foodOrder.findUnique({
      where: { id: Number(id) },
      include: { items: true },
    });

    if (!order) {
      return res
        .status(404)
        .json({ success: false, message: "Pesanan tidak ditemukan." });
    }

    if (order.status === "CANCELLED") {
      return res
        .status(400)
        .json({ success: false, message: "Pesanan sudah dibatalkan." });
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Jika dibatalkan, kembalikan stok produk
      if (status === "CANCELLED") {
        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: {
              stok: { increment: item.qty },
            },
          });
        }
      }

      return tx.foodOrder.update({
        where: { id: order.id },
        data: {
          status,
          staffId: order.staffId || req.user.id,
        },
        include: { items: { include: { product: true } } },
      });
    });

    res.status(200).json({
      success: true,
      message: `Status pesanan diubah menjadi ${status}.`,
      data: updated,
    });
  } catch (error) {
    console.error("Update order status error:", error);
    res
      .status(500)
      .json({ success: false, message: "Gagal memperbarui status pesanan." });
  }
};

module.exports = {
  getAllProducts,
  createProduct,
  updateProduct,
  createOrder,
  getOrderQueue,
  updateOrderStatus,
};
