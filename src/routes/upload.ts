import { Router } from "express";
import { authMiddleware } from "../middleware/auth";
import { getUploadSignature } from "../services/cloudinary";
import { get } from "http";

const router = Router();

// Placeholder pour les routes d'upload
// Ces routes seront implémentées plus tard
router.post("/image", (req, res) => {
  res.json({ message: "Image upload - Coming soon" });
});

router.get("/signature", getUploadSignature);

export default router;
