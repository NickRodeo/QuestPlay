const prisma = require("../config/db");

// Helper internal evaluasi quest member + status klaim
const evaluateMemberQuests = async (memberId) => {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0);
  const daysRemaining = Math.ceil((nextMonth - now) / (1000 * 60 * 60 * 24));
  const seasonCode = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}`;

  const [
    lifetimeSessions,
    monthlySessions,
    monthlyOrders,
    monthlyReviews,
    member,
    existingClaims,
  ] = await Promise.all([
    prisma.rentalSession.findMany({
      where: {
        customerId: memberId,
        status: "COMPLETED",
        paymentStatus: "PAID",
      },
      include: { unit: { select: { categoryId: true } } },
    }),
    prisma.rentalSession.findMany({
      where: {
        customerId: memberId,
        status: "COMPLETED",
        paymentStatus: "PAID",
        startedAt: { gte: startOfMonth },
      },
      include: { unit: { select: { categoryId: true } } },
    }),
    prisma.foodOrder.findMany({
      where: {
        customerId: memberId,
        status: "COMPLETED",
        paymentStatus: "PAID",
        createdAt: { gte: startOfMonth },
      },
      select: { total: true },
    }),
    prisma.unitReview.count({
      where: { memberId, createdAt: { gte: startOfMonth } },
    }),
    prisma.user.findUnique({
      where: { id: memberId },
      select: { id: true, name: true, memberCode: true },
    }),
    prisma.questClaim.findMany({
      where: { memberId },
    }),
  ]);

  const claimedMap = new Map(existingClaims.map((c) => [c.rewardCode, c]));

  const totalLifetimeSesi = lifetimeSessions.length;
  const uniqueCategories = new Set(
    lifetimeSessions.map((s) => s.unit.categoryId)
  );
  const monthlySeconds = monthlySessions.reduce(
    (sum, s) => sum + s.durasiDetik,
    0
  );
  const monthlyHours = Number((monthlySeconds / 3600).toFixed(2));
  const monthlyNightSessions = monthlySessions.filter((s) => {
    const hour = new Date(s.startedAt).getHours();
    return hour >= 20 || hour < 4;
  }).length;
  const monthlyFnbSpend = monthlyOrders.reduce((sum, o) => sum + o.total, 0);

  const codeSuffix = member?.memberCode || `M${memberId}`;

  // Hanya 3 Kategori Hadiah: PLAY_TIME, FREE_SNACK, DISCOUNT
  const rawQuests = [
    {
      id: "FIRST_PLAY",
      tipe: "PERMANEN",
      judul: "Pemanasan Pemain Baru",
      deskripsi: "Selesaikan dan lunasi sesi bermain pertamamu di QuestPlay.",
      target: 1,
      progress: Math.min(totalLifetimeSesi, 1),
      satuan: "sesi",
      rewardType: "FREE_SNACK",
      rewardValue: 5000, // Gratis minuman/snack maks Rp 5.000
      reward: "Gratis Snack / Minuman (Rp 5.000)",
      isCompleted: totalLifetimeSesi >= 1,
      rewardCode: totalLifetimeSesi >= 1 ? `QP-FIRST-${codeSuffix}` : null,
      seasonPeriod: null,
    },
    {
      id: "CONSOLE_EXPLORER",
      tipe: "PERMANEN",
      judul: "Penjelajah Konsol",
      deskripsi:
        "Coba bermain di minimal 2 kategori perangkat berbeda (misal PS5 & Xbox).",
      target: 2,
      progress: Math.min(uniqueCategories.size, 2),
      satuan: "kategori",
      rewardType: "DISCOUNT",
      rewardValue: 10000, // Potongan harga Rp 10.000
      reward: "Potongan Harga Rp 10.000",
      isCompleted: uniqueCategories.size >= 2,
      rewardCode:
        uniqueCategories.size >= 2 ? `QP-EXPLORE-${codeSuffix}` : null,
      seasonPeriod: null,
    },
    {
      id: "MARATHON_GAMER",
      tipe: "BULANAN",
      judul: "Maraton Gamer",
      deskripsi:
        "Kumpulkan akumulasi durasi bermain lunas minimal 3 jam bulan ini.",
      target: 3,
      progress: Math.min(monthlyHours, 3),
      satuan: "jam",
      rewardType: "PLAY_TIME",
      rewardValue: 60, // Gratis 60 menit (1 jam) bermain
      reward: "Gratis Jam Bermain +1 Jam",
      isCompleted: monthlyHours >= 3,
      rewardCode:
        monthlyHours >= 3 ? `QP-MARATHON-${codeSuffix}-${seasonCode}` : null,
      seasonPeriod: seasonCode,
    },
    {
      id: "NIGHT_OWL",
      tipe: "BULANAN",
      judul: "Pejuang Malam (Night Owl)",
      deskripsi:
        "Selesaikan 2 sesi bermain pada malam hari (20.00 - 04.00) bulan ini.",
      target: 2,
      progress: Math.min(monthlyNightSessions, 2),
      satuan: "sesi malam",
      rewardType: "PLAY_TIME",
      rewardValue: 30, // Gratis 30 menit bermain
      reward: "Gratis Jam Bermain +30 Menit",
      isCompleted: monthlyNightSessions >= 2,
      rewardCode:
        monthlyNightSessions >= 2
          ? `QP-NIGHT-${codeSuffix}-${seasonCode}`
          : null,
      seasonPeriod: seasonCode,
    },
    {
      id: "SNACK_SULTAN",
      tipe: "BULANAN",
      judul: "Mabar Sambil Ngemil",
      deskripsi:
        "Akumulasi transaksi jajanan lunas mencapai Rp 30.000 bulan ini.",
      target: 30000,
      progress: Math.min(monthlyFnbSpend, 30000),
      satuan: "rupiah",
      rewardType: "FREE_SNACK",
      rewardValue: 12000, // Gratis 1 snack maks Rp 12.000
      reward: "Gratis 1 Snack Pilihan (s/d Rp 12.000)",
      isCompleted: monthlyFnbSpend >= 30000,
      rewardCode:
        monthlyFnbSpend >= 30000
          ? `QP-SNACK-${codeSuffix}-${seasonCode}`
          : null,
      seasonPeriod: seasonCode,
    },
    {
      id: "TRUSTED_REVIEWER",
      tipe: "BULANAN",
      judul: "Kritikus Unit Andalan",
      deskripsi:
        "Berikan rating & ulasan untuk minimal 2 sesi bermain bulan ini.",
      target: 2,
      progress: Math.min(monthlyReviews, 2),
      satuan: "ulasan",
      rewardType: "DISCOUNT",
      rewardValue: 5000, // Potongan harga Rp 5.000
      reward: "Potongan Harga Rp 5.000",
      isCompleted: monthlyReviews >= 2,
      rewardCode:
        monthlyReviews >= 2 ? `QP-REVIEW-${codeSuffix}-${seasonCode}` : null,
      seasonPeriod: seasonCode,
    },
  ];

  const quests = rawQuests.map((q) => {
    const claimRecord = q.rewardCode ? claimedMap.get(q.rewardCode) : null;
    return {
      ...q,
      isClaimed: Boolean(claimRecord),
      claimedAt: claimRecord ? claimRecord.claimedAt : null,
    };
  });

  return { member, quests, seasonCode, daysRemaining };
};

// GET /api/quests/my (Member)
const getMyQuests = async (req, res) => {
  try {
    const { member, quests, seasonCode, daysRemaining } =
      await evaluateMemberQuests(req.user.id);
    const completedCount = quests.filter((q) => q.isCompleted).length;
    const claimedCount = quests.filter((q) => q.isClaimed).length;

    res.status(200).json({
      success: true,
      season: { periode: seasonCode, resetDalamHari: daysRemaining },
      summary: {
        memberCode: member?.memberCode || `M${req.user.id}`,
        questSelesai: `${completedCount}/${quests.length}`,
        questDiklaim: `${claimedCount}/${quests.length}`,
        semuaSelesai: completedCount === quests.length,
      },
      data: quests,
    });
  } catch (error) {
    console.error("Get my quests error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal memuat progres quest member.",
    });
  }
};

// GET /api/quests/member/:memberId/available (Kasir & Admin - Ambil Kupon Belum Diklaim saat Checkout)
const getMemberAvailableClaims = async (req, res) => {
  try {
    const memberId = Number(req.params.memberId);
    if (!memberId) {
      return res
        .status(400)
        .json({ success: false, message: "memberId tidak valid." });
    }

    const { member, quests } = await evaluateMemberQuests(memberId);
    if (!member) {
      return res
        .status(404)
        .json({ success: false, message: "Member tidak ditemukan." });
    }

    // Filter hanya quest yang SUDAH SELESAI dan BELUM DIKLAIM
    const availableCoupons = quests
      .filter((q) => q.isCompleted && !q.isClaimed && q.rewardCode)
      .map((q) => ({
        questId: q.id,
        judul: q.judul,
        tipe: q.tipe,
        rewardType: q.rewardType, // PLAY_TIME | FREE_SNACK | DISCOUNT
        rewardValue: q.rewardValue, // menit (untuk PLAY_TIME) atau rupiah (untuk FREE_SNACK / DISCOUNT)
        reward: q.reward,
        rewardCode: q.rewardCode,
        seasonPeriod: q.seasonPeriod,
      }));

    res.status(200).json({
      success: true,
      member,
      data: availableCoupons,
    });
  } catch (error) {
    console.error("Get member available claims error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal memuat daftar kupon member.",
    });
  }
};

// POST /api/quests/verify-code (Opsional/Cadangan Manual)
const verifyRewardCode = async (req, res) => {
  try {
    const { rewardCode } = req.body;
    if (!rewardCode) {
      return res
        .status(400)
        .json({ success: false, message: "Kode hadiah wajib diisi." });
    }

    const cleanCode = rewardCode.trim().toUpperCase();
    const parts = cleanCode.split("-");
    if (parts.length < 3 || parts[0] !== "QP") {
      return res
        .status(400)
        .json({
          success: false,
          message: "Format kode hadiah tidak dikenali.",
        });
    }

    const existingClaim = await prisma.questClaim.findUnique({
      where: { rewardCode: cleanCode },
    });
    if (existingClaim) {
      return res.status(400).json({
        success: false,
        message: `Kode hadiah ${cleanCode} SUDAH PERNAH DIKLAIM.`,
      });
    }

    const lastPart = parts[parts.length - 1];
    const hasSeasonSuffix = /^\d{6}$/.test(lastPart);
    const memberCode = hasSeasonSuffix
      ? parts.slice(2, -1).join("-")
      : parts.slice(2).join("-");

    const member = await prisma.user.findUnique({
      where: { memberCode },
      select: { id: true, name: true, memberCode: true },
    });

    if (!member) {
      return res
        .status(404)
        .json({ success: false, message: "Member tidak ditemukan." });
    }

    const { quests } = await evaluateMemberQuests(member.id);
    const matchedQuest = quests.find(
      (q) => q.isCompleted && q.rewardCode === cleanCode
    );

    if (!matchedQuest) {
      return res.status(400).json({
        success: false,
        message: "Kode tidak valid atau syarat quest belum terpenuhi.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Kode hadiah VALID dan siap diklaim!",
      data: { member, quest: matchedQuest },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Gagal memverifikasi kode hadiah.",
    });
  }
};

// POST /api/quests/claim-code (Opsional/Cadangan Manual)
const claimRewardCode = async (req, res) => {
  try {
    const { rewardCode } = req.body;
    const cashierId = req.user.id;
    if (!rewardCode) {
      return res
        .status(400)
        .json({ success: false, message: "Kode hadiah wajib diisi." });
    }

    const cleanCode = rewardCode.trim().toUpperCase();
    const parts = cleanCode.split("-");
    const lastPart = parts[parts.length - 1];
    const hasSeasonSuffix = /^\d{6}$/.test(lastPart);
    const memberCode = hasSeasonSuffix
      ? parts.slice(2, -1).join("-")
      : parts.slice(2).join("-");

    const member = await prisma.user.findUnique({ where: { memberCode } });
    if (!member) {
      return res
        .status(404)
        .json({ success: false, message: "Member tidak ditemukan." });
    }

    const { quests } = await evaluateMemberQuests(member.id);
    const matchedQuest = quests.find(
      (q) => q.isCompleted && !q.isClaimed && q.rewardCode === cleanCode
    );

    if (!matchedQuest) {
      return res.status(400).json({
        success: false,
        message: "Kode tidak valid atau sudah pernah diklaim.",
      });
    }

    const claim = await prisma.questClaim.create({
      data: {
        memberId: member.id,
        cashierId,
        questId: matchedQuest.id,
        rewardCode: cleanCode,
        rewardType: matchedQuest.rewardType,
        rewardName: matchedQuest.reward,
        seasonPeriod: matchedQuest.seasonPeriod,
      },
    });

    res.status(200).json({
      success: true,
      message: "Hadiah quest berhasil diklaim!",
      data: claim,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Gagal memproses klaim kode hadiah.",
    });
  }
};

module.exports = {
  evaluateMemberQuests,
  getMyQuests,
  getMemberAvailableClaims,
  verifyRewardCode,
  claimRewardCode,
};
