const prisma = require("../config/db");

// POST /api/payments (Kasir & Admin - Proses Pembayaran Sesi atau Order Jajanan Terpisah)
const createPayment = async (req, res) => {
  try {
    const { payableType, payableId, metode, uangDiterima } = req.body;

    if (!payableType || !["SESSION", "FOOD_ORDER"].includes(payableType)) {
      return res.status(400).json({
        success: false,
        message: "payableType harus SESSION atau FOOD_ORDER.",
      });
    }

    if (!payableId || !metode || !["CASH", "GATEWAY"].includes(metode)) {
      return res.status(400).json({
        success: false,
        message:
          "payableId dan metode pembayaran (CASH / GATEWAY) wajib diisi.",
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      let tagihanTotal = 0;

      if (payableType === "SESSION") {
        const session = await tx.rentalSession.findUnique({
          where: { id: Number(payableId) },
          include: { foodOrders: { where: { paymentStatus: "PENDING" } } },
        });

        if (!session) throw new Error("Sesi rental tidak ditemukan.");
        if (session.status !== "COMPLETED") {
          throw new Error(
            "Sesi rental harus dihentikan (STOP) terlebih dahulu sebelum dibayar."
          );
        }
        if (session.paymentStatus === "PAID") {
          throw new Error("Tagihan sesi ini sudah lunas.");
        }

        // Hitung ulang total gabungan (billing + jajanan pending yang terikat ke sesi)
        const totalJajanan = session.foodOrders.reduce(
          (sum, o) => sum + o.total,
          0
        );
        tagihanTotal =
          session.total > 0 ? session.total : session.subtotal + totalJajanan;

        // Validasi uang tunai jika CASH
        if (
          metode === "CASH" &&
          uangDiterima !== undefined &&
          Number(uangDiterima) < tagihanTotal
        ) {
          throw new Error(
            `Uang diterima kurang (Total tagihan: Rp ${tagihanTotal.toLocaleString(
              "id-ID"
            )}).`
          );
        }

        // Tandai sesi & semua jajanan terikat menjadi PAID
        await tx.rentalSession.update({
          where: { id: session.id },
          data: { paymentStatus: "PAID", total: tagihanTotal },
        });

        if (session.foodOrders.length > 0) {
          await tx.foodOrder.updateMany({
            where: { sessionId: session.id, paymentStatus: "PENDING" },
            data: { paymentStatus: "PAID" },
          });
        }
      } else {
        // FOOD_ORDER mandiri (walk-in / tanpa sesi)
        const order = await tx.foodOrder.findUnique({
          where: { id: Number(payableId) },
        });

        if (!order) throw new Error("Pesanan jajanan tidak ditemukan.");
        if (order.sessionId) {
          throw new Error(
            "Pesanan ini tergabung dalam sesi bermain. Bayar melalui tagihan sesi."
          );
        }
        if (order.paymentStatus === "PAID") {
          throw new Error("Pesanan jajanan ini sudah lunas.");
        }

        tagihanTotal = order.total;

        if (
          metode === "CASH" &&
          uangDiterima !== undefined &&
          Number(uangDiterima) < tagihanTotal
        ) {
          throw new Error(
            `Uang diterima kurang (Total tagihan: Rp ${tagihanTotal.toLocaleString(
              "id-ID"
            )}).`
          );
        }

        await tx.foodOrder.update({
          where: { id: order.id },
          data: {
            paymentStatus: "PAID",
            status:
              order.status === "PENDING_PAYMENT" ? "QUEUED" : order.status,
          },
        });
      }

      const gatewayRef =
        metode === "GATEWAY"
          ? `GW-${payableType}-${payableId}-${Date.now()}`
          : null;

      const payment = await tx.payment.create({
        data: {
          payableType,
          payableId: Number(payableId),
          metode,
          jumlah: tagihanTotal,
          gatewayRef,
          status: "PAID",
        },
      });

      const kembalian =
        metode === "CASH" && uangDiterima !== undefined
          ? Math.max(0, Number(uangDiterima) - tagihanTotal)
          : 0;

      return { payment, tagihanTotal, kembalian };
    });

    res.status(201).json({
      success: true,
      message: "Pembayaran berhasil dicatat.",
      data: result.payment,
      ringkasan: {
        totalTagihan: result.tagihanTotal,
        uangDiterima:
          metode === "CASH"
            ? Number(uangDiterima ?? result.tagihanTotal)
            : result.tagihanTotal,
        kembalian: result.kembalian,
      },
    });
  } catch (error) {
    console.error("Create payment error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
};

// GET /api/payments (Admin & Pegawai - Riwayat Pembayaran)
const getAllPayments = async (req, res) => {
  try {
    const { metode, payableType } = req.query;
    const whereClause = {};
    if (metode) whereClause.metode = metode;
    if (payableType) whereClause.payableType = payableType;

    const payments = await prisma.payment.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    const totalPemasukan = payments
      .filter((p) => p.status === "PAID")
      .reduce((sum, p) => sum + p.jumlah, 0);

    res.status(200).json({
      success: true,
      totalPemasukan,
      data: payments,
    });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Gagal memuat riwayat pembayaran." });
  }
};

module.exports = {
  createPayment,
  getAllPayments,
};
