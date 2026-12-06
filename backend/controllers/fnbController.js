const prisma = require("../config/db");

// Helper otomatis batalkan pesanan mandiri PENDING_PAYMENT yang melewati 15 menit (anti-order fiktif)
const expireUnpaidStandaloneOrders = async () => {
  const cutoff = new Date(Date.now() - 15 * 60 * 1000);
  const expiredOrders = await prisma.foodOrder.findMany({
    where: {
      sessionId: null,
      status: "PENDING_PAYMENT",
      paymentStatus: "PENDING",
      createdAt: { lt: cutoff },
    },
    include: { items: true },
  });

  if (expiredOrders.length > 0) {
    await prisma.$transaction(async (tx) => {
      for (const order of expiredOrders) {
        for (const item of order.items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stok: { increment: item.qty } },
          });
        }
        await tx.foodOrder.update({
          where: { id: order.id },
          data: { status: "CANCELLED" },
        });
      }
    });
  }
};

// ==========================================
// 1. KATALOG PRODUK JAJANAN
// ==========================================

// GET /api/fnb/products (Publik)
const getAllProducts = async (req, res) => {
  try {
    await expireUnpaidStandaloneOrders();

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
    await expireUnpaidStandaloneOrders();

    const { sessionId, unitKode, items } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Daftar item pesanan tidak boleh kosong.",
      });
    }

    const totalQty = items.reduce((sum, it) => sum + Number(it.qty || 0), 0);

    const order = await prisma.$transaction(async (tx) => {
      let targetSession = null;

      if (userRole === "PELANGGAN") {
        // Server mendeteksi langsung apakah member sedang memiliki sesi bermain aktif
        targetSession = await tx.rentalSession.findFirst({
          where: {
            customerId: userId,
            status: { in: ["RUNNING", "PAUSED"] },
          },
          include: { unit: true },
        });

        if (targetSession) {
          // Batasi maksimal 3 order belum lunas dalam 1 sesi bermain
          const sessionPendingCount = await tx.foodOrder.count({
            where: {
              sessionId: targetSession.id,
              paymentStatus: "PENDING",
              status: { not: "CANCELLED" },
            },
          });
          if (sessionPendingCount >= 3) {
            throw new Error(
              "Maksimal 3 pesanan F&B aktif dalam satu sesi bermain. Hubungi kasir untuk pesanan tambahan."
            );
          }
        } else {
          // Member tidak sedang main (Pesan Mandiri): anti-spam maksimal 1 order belum dibayar
          const existingUnpaid = await tx.foodOrder.findFirst({
            where: {
              customerId: userId,
              sessionId: null,
              status: "PENDING_PAYMENT",
              paymentStatus: "PENDING",
            },
          });
          if (existingUnpaid) {
            throw new Error(
              `Kamu masih memiliki pesanan #${existingUnpaid.id} yang belum dibayar. Selesaikan pembayaran di kasir atau batalkan pesanan sebelumnya.`
            );
          }

          if (totalQty > 5) {
            throw new Error(
              "Pesanan mandiri (tanpa sesi bermain aktif) dibatasi maksimal 5 item. Untuk pesanan besar, silakan pesan langsung di meja kasir."
            );
          }
        }
      } else if (sessionId) {
        // Kasir/Admin memilih sesi unit tertentu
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

        // Kurangi stok sementara (akan dikembalikan otomatis jika mandiri tidak dibayar > 15 menit)
        await tx.product.update({
          where: { id: product.id },
          data: {
            stok: product.stok - qty,
          },
        });
      }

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
      message: order.sessionId
        ? `Pesanan masuk antrean dapur & digabung ke tagihan unit ${order.session?.unit?.kode}.`
        : "Pesanan tercatat! Segera lakukan pembayaran di kasir dalam 15 menit sebelum otomatis hangus.",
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
    await expireUnpaidStandaloneOrders();

    const order = await prisma.$transaction(
      async (tx) => {
        // 1. Cek stok & potong stok semua item secara paralel (lebih cepat di cloud DB)
        const productIds = items.map((i) => Number(i.productId));
        const products = await tx.product.findMany({
          where: { id: { in: productIds } },
        });
        const productMap = new Map(products.map((p) => [p.id, p]));

        let total = 0;
        const orderItemsData = [];

        for (const item of items) {
          const prod = productMap.get(Number(item.productId));
          if (!prod)
            throw new Error(`Produk ID ${item.productId} tidak ditemukan.`);
          if (prod.stok < item.qty) {
            throw new Error(
              `Stok ${prod.nama} tidak mencukupi (sisa: ${prod.stok}).`
            );
          }

          const subtotal = prod.harga * item.qty;
          total += subtotal;

          orderItemsData.push({
            productId: prod.id,
            qty: item.qty,
            hargaSatuan: prod.harga,
            subtotal,
          });
        }

        // Kurangi stok semua item secara bersamaan
        await Promise.all(
          orderItemsData.map((it) =>
            tx.product.update({
              where: { id: it.productId },
              data: { stok: { decrement: it.qty } },
            })
          )
        );

        // 2. Buat pesanan F&B
        return await tx.foodOrder.create({
          data: {
            sessionId: sessionId ? Number(sessionId) : null,
            customerId: req.user?.id || null,
            total,
            status: sessionId ? "QUEUED" : "PENDING_PAYMENT",
            paymentStatus: "PENDING",
            items: { create: orderItemsData },
          },
          include: { items: { include: { product: true } } },
        });
      },
      {
        maxWait: 10000, // Maksimal tunggu koneksi 10 detik
        timeout: 15000, // Maksimal durasi transaksi 15 detik (dari default 5 detik)
      }
    );

    res.status(200).json({ success: true, data: orders });
  } catch (error) {
    console.error("Get order queue error:", error);
    res
      .status(500)
      .json({ success: false, message: "Gagal memuat antrian pesanan." });
  }
};

// GET /api/fnb/orders/my (Member - Cek Pesanan F&B Milik Sendiri & Info Sesi Aktif)
const getMyOrders = async (req, res) => {
  try {
    await expireUnpaidStandaloneOrders();

    const [orders, activeSession] = await Promise.all([
      prisma.foodOrder.findMany({
        where: { customerId: req.user.id },
        include: {
          session: { include: { unit: true } },
          items: { include: { product: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.rentalSession.findFirst({
        where: {
          customerId: req.user.id,
          status: { in: ["RUNNING", "PAUSED"] },
        },
        include: { unit: true },
      }),
    ]);

    res.status(200).json({
      success: true,
      activeSession: activeSession || null,
      data: orders,
    });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Gagal memuat riwayat pesanan F&B." });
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

    // Cegah kasir memasak/menyelesaikan pesanan mandiri yang BELUM dibayar
    if (
      !order.sessionId &&
      order.paymentStatus !== "PAID" &&
      status !== "CANCELLED"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Pesanan mandiri wajib dibayar lunas di kasir terlebih dahulu sebelum diproses atau diantar.",
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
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
  getMyOrders,
  updateOrderStatus,
};
