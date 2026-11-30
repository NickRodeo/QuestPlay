const prisma = require("../config/db");

// Helper internal evaluasi quest member + status klaim dari tabel quest_claims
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
    monthlyReservations,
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
    prisma.reservation.count({
      where: {
        memberId,
        status: "COMPLETED",
      },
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

  const rawQuests = [
    {
      id: "FIRST_PLAY",
      tipe: "PERMANEN",
      judul: "Pemanasan Pemain Baru",
      deskripsi: "Selesaikan dan lunasi sesi bermain pertamamu di QuestPlay.",
      target: 1,
      progress: Math.min(totalLifetimeSesi, 1),
      satuan: "sesi",
      reward: "Gratis Es Teh / Minuman Rp 5.000",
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
      reward: "Voucher Diskon Sewa Rp 10.000",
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
      reward: "Gratis Main 1 Jam (Reguler)",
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
      reward: "Bonus Waktu Bermain +30 Menit",
      isCompleted: monthlyNightSessions >= 2,
      rewardCode:
        monthlyNightSessions >= 2
          ? `QP-NIGHT-${codeSuffix}-${seasonCode}`
          : null,
      seasonPeriod: seasonCode,
    },
    {
      id: "ON_TIME_RESERVATION",
      tipe: "BULANAN",
      judul: "Tepat Waktu",
      deskripsi:
        "Lakukan reservasi unit dan berhasil check-in minimal 2 kali bulan ini.",
      target: 2,
      progress: Math.min(monthlyReservations, 2),
      satuan: "check-in",
      reward: "Prioritas Hold Reservasi +15 Menit",
      isCompleted: monthlyReservations >= 2,
      rewardCode:
        monthlyReservations >= 2
          ? `QP-ONTIME-${codeSuffix}-${seasonCode}`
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
      reward: "Gratis 1 Snack Pilihan",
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
      reward: "Voucher Diskon Rental Rp 5.000",
      isCompleted: monthlyReviews >= 2,
      rewardCode:
        monthlyReviews >= 2 ? `QP-REVIEW-${codeSuffix}-${seasonCode}` : null,
      seasonPeriod: seasonCode,
    },
  ];

  // Gabungkan status klaim dari tabel quest_claims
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
      detail: error.message,
    });
  }
};

// POST /api/quests/verify-code (Kasir & Admin - Cek Keaslian Sebelum Klaim)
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
        message: `Kode hadiah ${cleanCode} SUDAH PERNAH DIKLAIM pada ${new Date(
          existingClaim.claimedAt
        ).toLocaleString("id-ID")}.`,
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
      return res.status(404).json({
        success: false,
        message: `Member dengan kode ${memberCode} tidak ditemukan.`,
      });
    }

    const { quests } = await evaluateMemberQuests(member.id);
    const matchedQuest = quests.find(
      (q) => q.isCompleted && q.rewardCode === cleanCode
    );

    if (!matchedQuest) {
      return res.status(400).json({
        success: false,
        message:
          "Kode tidak valid, syarat quest belum terpenuhi, atau periode bulan sudah kedaluwarsa.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Kode hadiah VALID dan siap diklaim!",
      data: {
        member: { name: member.name, memberCode: member.memberCode },
        quest: {
          id: matchedQuest.id,
          judul: matchedQuest.judul,
          tipe: matchedQuest.tipe,
          reward: matchedQuest.reward,
          rewardCode: matchedQuest.rewardCode,
        },
      },
    });
  } catch (error) {
    console.error("Verify reward code error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal memverifikasi kode hadiah.",
      detail: error.message,
    });
  }
};

// POST /api/quests/claim-code (Kasir & Admin - Tukar Hadiah & Simpan ke Tabel quest_claims)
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
    if (parts.length < 3 || parts[0] !== "QP") {
      return res
        .status(400)
        .json({
          success: false,
          message: "Format kode hadiah tidak dikenali.",
        });
    }

    // 1. Cek di tabel quest_claims apakah sudah pernah dipakai
    const existingClaim = await prisma.questClaim.findUnique({
      where: { rewardCode: cleanCode },
    });
    if (existingClaim) {
      return res.status(400).json({
        success: false,
        message: `Kode hadiah ${cleanCode} SUDAH PERNAH DIGUNAKAN pada ${new Date(
          existingClaim.claimedAt
        ).toLocaleString("id-ID")}.`,
      });
    }

    // 2. Cari pemilik kode member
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
      return res.status(404).json({
        success: false,
        message: `Member dengan kode ${memberCode} tidak ditemukan.`,
      });
    }

    // 3. Validasi syarat quest di database
    const { quests } = await evaluateMemberQuests(member.id);
    const matchedQuest = quests.find(
      (q) => q.isCompleted && q.rewardCode === cleanCode
    );

    if (!matchedQuest) {
      return res.status(400).json({
        success: false,
        message:
          "Kode tidak valid, syarat quest belum terpenuhi, atau periode bulan sudah kedaluwarsa.",
      });
    }

    // 4. Simpan permanen ke tabel quest_claims (otomatis hangus untuk pemakaian berikutnya)
    const claim = await prisma.questClaim.create({
      data: {
        memberId: member.id,
        cashierId,
        questId: matchedQuest.id,
        rewardCode: cleanCode,
        rewardName: matchedQuest.reward,
        seasonPeriod: matchedQuest.seasonPeriod,
      },
    });

    res.status(200).json({
      success: true,
      message:
        "Hadiah quest berhasil diklaim! Status quest member kini TERPAKAI.",
      data: {
        claimId: claim.id,
        claimedAt: claim.claimedAt,
        member: { name: member.name, memberCode: member.memberCode },
        quest: {
          judul: matchedQuest.judul,
          tipe: matchedQuest.tipe,
          reward: matchedQuest.reward,
          rewardCode: matchedQuest.rewardCode,
        },
      },
    });
  } catch (error) {
    console.error("Claim reward code error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal memproses klaim kode hadiah.",
      detail: error.message,
    });
  }
};

module.exports = { getMyQuests, verifyRewardCode, claimRewardCode };
