const prisma = require("../config/db");

// Shift harus diopen terlebih dahulu sebelum masuk ke suatu routes
const requireOpenShift = async (req, res, next) => {
  try {
    const activeShift = await prisma.shift.findFirst({
      where: {
        staffId: req.user.id,
        closedAt: null,
      },
    });

    if (!activeShift) {
      return res.status(403).json({
        success: false,
        message:
          "Shift kasir belum dibuka. Buka shift terlebih dahulu sebelum melayani transaksi.",
      });
    }

    req.activeShift = activeShift;
    next();
  } catch (error) {
    console.error("Require open shift error:", error);
    res.status(500).json({
      success: false,
      message: "Gagal memverifikasi status shift kasir.",
    });
  }
};

module.exports = { requireOpenShift };
