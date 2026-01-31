import "./loadenv.js";
import express from "express";
import cors from "cors";
import { generateFinancialReport } from "./services/llmservice.js";

const app = express();
app.use(express.json());

app.use(cors({
  origin: ["http://localhost:3001", "http://127.0.0.1:3001", "https://llm-api-4pah.onrender.com", "https://glowing-lebkuchen-91153a.netlify.app/"],
  methods: ["GET", "POST", "OPTIONS"],
  credentials: true,
  allowedHeaders: ["Content-Type", "Authorization"],
}));

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

app.post("/api/generate-report", async (req, res) => {
  try {
    console.log("📥 Données reçues:", req.body);
    const financialData = req.body;

    if (!financialData.entreprise || !financialData.periode) {
      return res.status(400).json({
        success: false,
        message: "Données manquantes: entreprise et période sont requis",
      });
    }

    const reportData = await generateFinancialReport(financialData);
    console.log("✅ Rapport généré avec succès");
    res.json({
      success: true,
      data: reportData,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("❌ Erreur dans /api/generate-report:", error);
    if (error.message.includes("API key") || error.message.includes("Gemini")) {
      return res.status(401).json({
        success: false,
        message: "Erreur d'authentification Gemini API",
        error: "Vérifiez votre clé API Gemini dans le fichier .env",
      });
    }
    res.status(500).json({
      success: false,
      message: "Erreur lors de la génération du rapport",
      error: process.env.NODE_ENV === "development" ? error.message : "Erreur interne",
    });
  }
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "healthy",
    service: "API LLM Rapport Financier",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development",
  });
});

app.get("/", (req, res) => {
  res.json({
    message: "API LLM Rapport Financier",
    endpoints: {
      generateReport: "POST /api/generate-report",
      healthCheck: "GET /api/health",
    },
  });
});

app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    message: "Route non trouvée",
    path: req.originalUrl,
  });
});

app.use((err, req, res, next) => {
  console.error("💥 Erreur globale:", err);
  res.status(500).json({
    success: false,
    message: "Erreur interne du serveur",
    error: process.env.NODE_ENV === "development" ? err.message : undefined,
  });
});

const PORT = Number(process.env.PORT) || 3000;
const server = app.listen(PORT, () => {
  console.log(`🚀 API démarrée sur http://localhost:${PORT}`);
  console.log(`📊 Environnement: ${process.env.NODE_ENV || "development"}`);
  const key = (process.env.GEMINI_API_KEY || "").replace(/^["']|["']$/g, "").trim();
  console.log(`🔑 Gemini API Key: ${key ? "✓ Définie" : "✗ Non définie"}`);
  if (key && key.length < 20) {
    console.warn("⚠️ La clé API semble trop courte. Vérifiez votre fichier .env");
  }
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`\n❌ Port ${PORT} déjà utilisé. Options :`);
    console.error(`   1. Définir PORT=3002 dans api/.env (puis VITE_API_URL=http://localhost:3002 dans frontend/.env)`);
    console.error(`   2. Fermer le processus qui utilise le port :`);
    console.error(`      Windows : netstat -ano | findstr :${PORT}   puis  taskkill /PID <pid> /F`);
    console.error(`      Linux/Mac : lsof -i :${PORT}   puis  kill <pid>\n`);
    process.exit(1);
  }
  throw err;
});
