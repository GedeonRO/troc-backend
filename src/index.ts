import "dotenv/config";
import express from "express";
import cors from "cors";
import compression from "compression";
import morgan from "morgan";

import { createServer } from "http";


import { testDatabaseConnection } from "./config/database";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { authMiddleware } from "./middleware/auth";

// Routes
import authRoutes from "./routes/auth";
import profileRoutes from "./routes/profiles";
import productRoutes from "./routes/products";


import uploadRoutes from "./routes/upload";


const app = express();
const server = createServer(app);

// Configuration du port
const PORT = process.env["PORT"] || 3000;
const HOST = process.env["HOST"] || "localhost";

// =============================================================================
// MIDDLEWARES GLOBAUX
// =============================================================================

// CORS Configuration
app.use(cors({
  origin: [
    "http://localhost:5173", // Vite dev server
    "http://localhost:3000", // React dev server
    "http://localhost:4173", // Vite preview
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Compression
app.use(compression());

// Body parsing
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));



// =============================================================================
// ROUTES
// =============================================================================



// Routes publiques
app.use("/api/auth", authRoutes);

// Routes protégées (nécessitent une authentification)
app.use("/api/profiles", authMiddleware, profileRoutes);
app.use("/api/products", productRoutes); // Certaines routes sont publiques


app.use("/api/upload", authMiddleware, uploadRoutes);

// Route racine
app.get("/", (_req, res) => {
  res.json({
    message: "TROC API v1.0.0",
    status: "running",
    timestamp: new Date().toISOString(),
    documentation: "/api/docs",
    health: "/api/health",
  });
});

// Route de documentation (simple)
app.get("/api/docs", (_req, res) => {
  res.json({
    message: "API Documentation",
    version: "1.0.0",
    endpoints: {
      auth: "/api/auth/*",
      profiles: "/api/profiles/*",
      products: "/api/products/*",
      productRequests: "/api/product-requests/*",
      credits: "/api/credits/*",
      exchanges: "/api/exchanges/*",
      messages: "/api/messages/*",
      notifications: "/api/notifications/*",
      upload: "/api/upload/*",
      webhooks: "/api/webhooks/*",
      health: "/api/health/*",
    },
    documentation:
      "https://github.com/your-repo/troc-backend/blob/main/docs/API_Documentation.md",
  });
});

// =============================================================================
// GESTION D'ERREURS
// =============================================================================

// 404 - Route non trouvée
app.use(notFoundHandler);

// Gestionnaire d'erreurs global
app.use(errorHandler);

// =============================================================================
// DÉMARRAGE DU SERVEUR
// =============================================================================

async function startServer() {
  try {
    // Test de connexion à la base de données
    console.log("🔄 Testing database connection...");
    const dbConnected = await testDatabaseConnection();

    if (!dbConnected) {
      throw new Error("Failed to connect to database");
    }

    // Démarrer le serveur
    server.listen(Number(PORT), HOST, () => {
      console.log(`🚀 Server running on http://${HOST}:${PORT}`);
      console.log(`📚 API Documentation: http://${HOST}:${PORT}/api/docs`);
      console.log(`❤️  Health Check: http://${HOST}:${PORT}/api/health`);
      console.log(`🌍 Environment: ${process.env["NODE_ENV"]}`);
    });
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
}

// Gestion gracieuse de l'arrêt
process.on("SIGTERM", () => {
  console.log("🛑 SIGTERM received, shutting down gracefully...");
  server.close(() => {
    console.log("✅ Process terminated");
    process.exit(0);
  });
});

process.on("SIGINT", () => {
  console.log("🛑 SIGINT received, shutting down gracefully...");
  server.close(() => {
    console.log("✅ Process terminated");
    process.exit(0);
  });
});

// Gestion des erreurs non capturées
process.on("unhandledRejection", (reason, promise) => {
  console.error("Unhandled Rejection at:", promise, "reason:", reason);
  process.exit(1);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught Exception:", error);
  process.exit(1);
});

// Démarrer le serveur
startServer();
