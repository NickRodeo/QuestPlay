require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const prisma = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const unitRoutes = require("./routes/unitRoutes");
const sessionRoutes = require("./routes/sessionRoutes");
const shiftRoutes = require("./routes/shiftRoutes");
const fnbRoutes = require("./routes/fnbRoutes");
const reservationRoutes = require("./routes/reservationRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const questRoutes = require("./routes/questRoutes");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware Keamanan & Parser
app.use(helmet()); // Melindungi HTTP headers
// app.use(cors()); // Mengizinkan akses dari Frontend React
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json()); // Parsing body JSON

// Route API
app.use("/api/auth", authRoutes);
app.use("/api/units", unitRoutes);
app.use("/api/sessions", sessionRoutes);
app.use("/api/shifts", shiftRoutes);
app.use("/api/fnb", fnbRoutes);
app.use("/api/reservations", reservationRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/quests", questRoutes);

// Route Test Dasar
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "success",
    message: "Server Rental Game API berjalan lancar.",
  });
});

// Route untuk mengetes tampilkan data nyata dari MySQL
app.get("/api/test-db", async (req, res) => {
  try {
    const daftarUnit = await prisma.unit.findMany({
      include: { category: true },
    });

    res.status(200).json({
      status: "success",
      data: daftarUnit,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      message: "Gagal mengakses database",
      error: error.message,
    });
  }
});

if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => {
    console.log(`Server QuestPlay berjalan di port ${PORT}`);
  });
}

module.exports = app;
