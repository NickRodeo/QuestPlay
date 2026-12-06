const prisma = require("../config/db");
const { evaluateMemberQuests } = require("./questController");

// Helper hitung nominal potongan kupon berdasarkan jenis transaksi
const calculateCouponDeductions = ({
  coupons,
  payableType,
  rentalSubtotal = 0,
  fnbSubtotal = 0,
  tarifPerJam = 0,
}) => {
  let remainingRental = rentalSubtotal;
  let remainingFnb = fnbSubtotal;
  let totalDiscount = 0;
  const appliedDetails = [];

  for (const c of coupons) {
    let cut = 0;

    if (c.rewardType === "PLAY_TIME") {
      // Hanya berlaku untuk tagihan sesi bermain
      if (payableType !== "SESSION" || remainingRental <= 0) continue;
      const freeAmount = Math.round((tarifPerJam / 60) * c.rewardValue);
      cut = Math.min(remainingRental, freeAmount);
      remainingRental -= cut;
    } else if (c.rewardType === "FREE_SNACK") {
      // Berlaku jika ada item F&B di tagihan sesi maupun order F&B mandiri
      if (remainingFnb <= 0) continue;
      cut = Math.min(remainingFnb, c.rewardValue);
      remainingFnb -= cut;
    } else if (c.rewardType === "DISCOUNT") {
      // Potongan harga umum (bisa untuk sisa rental maupun F&B)
      const currentRemaining = remainingRental + remainingFnb;
      if (currentRemaining <= 0) continue;
      cut = Math.min(currentRemaining, c.rewardValue);
      if (remainingRental >= cut) {
        remainingRental -= cut;
      } else {
        const leftover = cut - remainingRental;
        remainingRental = 0;
        remainingFnb = Math.max(0, remainingFnb - leftover);
      }
    }

    if (cut > 0) {
      totalDiscount += cut;
      appliedDetails.push({
        rewardCode: c.rewardCode,
        rewardName: c.reward,
        rewardType: c.rewardType,
        potongan: cut,
      });
    }
  }

  return { totalDiscount, appliedDetails };
};

// POST /api/payments (Kasir & Admin - Proses Pembayaran + Otomatis Klaim Kupon Quest)
// POST /api/payments (Kasir & Admin - Proses Pembayaran + Otomatis Klaim Kupon Quest)
const createPayment = async (req, res) => {
  try {
    const {
      payableType,
      payableId,
      metode,
      uangDiterima,
      selectedRewardCodes = [],
    } = req.body;
    const cashierId = req.user.id;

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

    // 1. Ambil & validasi data transaksi + kupon di LUAR $transaction agar tidak membebani durasi kunci transaksi
    let memberId = null;
    let rentalSubtotal = 0;
    let fnbSubtotal = 0;
    let tarifPerJam = 0;
    let originalTotal = 0;
    let orderStatusToUpdate = null;

    if (payableType === "SESSION") {
      const session = await prisma.rentalSession.findUnique({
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

      memberId = session.customerId;
      rentalSubtotal = session.subtotal;
      tarifPerJam = session.tarifSnapshot;
      fnbSubtotal = session.foodOrders.reduce((sum, o) => sum + o.total, 0);
      originalTotal = rentalSubtotal + fnbSubtotal;
    } else {
      const order = await prisma.foodOrder.findUnique({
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

      memberId = order.customerId;
      fnbSubtotal = order.total;
      originalTotal = order.total;
      orderStatusToUpdate =
        order.status === "PENDING_PAYMENT" ? "QUEUED" : order.status;
    }

    // Validasi kupon member sebelum masuk transaksi write
    let validCoupons = [];
    if (Array.isArray(selectedRewardCodes) && selectedRewardCodes.length > 0) {
      if (!memberId) {
        throw new Error(
          "Transaksi tamu Walk-In tidak dapat menggunakan kupon quest member."
        );
      }
      const { quests } = await evaluateMemberQuests(memberId);
      const uniqueCodes = [
        ...new Set(selectedRewardCodes.map((c) => c.trim().toUpperCase())),
      ];

      for (const code of uniqueCodes) {
        const matched = quests.find(
          (q) => q.isCompleted && !q.isClaimed && q.rewardCode === code
        );
        if (!matched) {
          throw new Error(
            `Kupon ${code} tidak valid atau sudah pernah digunakan.`
          );
        }
        validCoupons.push(matched);
      }
    }

    const { totalDiscount, appliedDetails } = calculateCouponDeductions({
      coupons: validCoupons,
      payableType,
      rentalSubtotal,
      fnbSubtotal,
      tarifPerJam,
    });

    const tagihanTotal = Math.max(0, originalTotal - totalDiscount);

    if (
      metode === "CASH" &&
      uangDiterima !== undefined &&
      Number(uangDiterima) < tagihanTotal
    ) {
      throw new Error(
        `Uang diterima kurang (Total tagihan setelah kupon: Rp ${tagihanTotal.toLocaleString(
          "id-ID"
        )}).`
      );
    }

    // 2. Eksekusi penulisan ke database secara paralel & timeout 15 detik
    const result = await prisma.$transaction(
      async (tx) => {
        if (appliedDetails.length > 0) {
          await Promise.all(
            appliedDetails.map((applied) => {
              const couponObj = validCoupons.find(
                (c) => c.rewardCode === applied.rewardCode
              );
              return tx.questClaim.create({
                data: {
                  memberId,
                  cashierId,
                  questId: couponObj.id,
                  rewardCode: couponObj.rewardCode,
                  rewardType: couponObj.rewardType,
                  rewardName: couponObj.reward,
                  seasonPeriod: couponObj.seasonPeriod,
                },
              });
            })
          );
        }

        if (payableType === "SESSION") {
          await Promise.all([
            tx.rentalSession.update({
              where: { id: Number(payableId) },
              data: { paymentStatus: "PAID", total: tagihanTotal },
            }),
            tx.foodOrder.updateMany({
              where: { sessionId: Number(payableId), paymentStatus: "PENDING" },
              data: { paymentStatus: "PAID" },
            }),
          ]);
        } else {
          await tx.foodOrder.update({
            where: { id: Number(payableId) },
            data: {
              paymentStatus: "PAID",
              status: orderStatusToUpdate,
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

        return payment;
      },
      {
        maxWait: 10000,
        timeout: 15000,
      }
    );

    const kembalian =
      metode === "CASH" && uangDiterima !== undefined
        ? Math.max(0, Number(uangDiterima) - tagihanTotal)
        : 0;

    res.status(201).json({
      success: true,
      message:
        appliedDetails.length > 0
          ? `Pembayaran lunas! ${appliedDetails.length} kupon quest otomatis diklaim.`
          : "Pembayaran berhasil dicatat.",
      data: result,
      ringkasan: {
        tagihanAwal: originalTotal,
        potonganKupon: totalDiscount,
        kuponDipakai: appliedDetails,
        totalTagihan: tagihanTotal,
        uangDiterima:
          metode === "CASH"
            ? Number(uangDiterima ?? tagihanTotal)
            : tagihanTotal,
        kembalian,
      },
    });
  } catch (error) {
    console.error("Create payment error:", error);
    res.status(400).json({ success: false, message: error.message });
  }
};

// GET /api/payments (Tetap sama)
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
