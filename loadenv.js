/**
 * Doit être importé en premier dans server.js pour que GEMINI_API_KEY
 * soit défini avant le chargement de llmservice.js (évite 403 Forbidden).
 */
import { config } from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
config({ path: path.resolve(__dirname, "..", ".env") });
config({ path: path.resolve(__dirname, ".env") });
config();
