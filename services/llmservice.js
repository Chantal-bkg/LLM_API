import { GoogleGenerativeAI } from "@google/generative-ai";

// Nettoyer la clé (espaces, guillemets) pour éviter les erreurs de copier-coller
const rawKey = process.env.GEMINI_API_KEY || "";
const GEMINI_API_KEY = rawKey.replace(/^["']|["']$/g, "").trim();
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

function buildFinancialPrompt(data) {
  const marge = data.chiffre_affaires > 0
    ? (data.resultat_net / data.chiffre_affaires * 100).toFixed(2)
    : 0;

  return `
Tu es un analyste financier professionnel.
Génère une analyse structurée pour le rapport de l'entreprise ${data.entreprise} (${data.periode}).

RENVOIE UNIQUEMENT UN OBJET JSON VALIDE. Le format DOIT être :
{
  "resumeExecutif": "Texte concis de 3-4 lignes",
  "performance": {
    "analyse": "Texte détaillé sur la performance (4-5 phrases)",
    "chiffreAffaires": ${data.chiffre_affaires},
    "resultatNet": ${data.resultat_net},
    "marge": ${marge},
    "charges": ${data.charges},
    "tresorerie": ${data.tresorerie},
    "dettes": ${data.dettes}
  },
  "situationFinanciere": "Texte d'analyse de la situation financière (4-5 phrases)",
  "perspectives": "Texte sur les perspectives futures (3-4 phrases)",
  "conclusion": "Texte de conclusion synthétique (2-3 phrases)"
}

Données à analyser:
Entreprise: ${data.entreprise}
Secteur: ${data.secteur}
Période: ${data.periode}
Devise: ${data.devise}
Chiffre d'affaires: ${data.chiffre_affaires} ${data.devise}
Charges: ${data.charges} ${data.devise}
Résultat net: ${data.resultat_net} ${data.devise}
Trésorerie: ${data.tresorerie} ${data.devise}
Dettes: ${data.dettes} ${data.devise}
Événements clés: ${data.evenements_cles}

IMPORTANT : RENVOIE UNIQUEMENT LE JSON, SANS TEXTE SUPPLÉMENTAIRE.
`;
}

export async function generateFinancialReport(data) {
  const calculatedMargin = data.chiffre_affaires > 0
    ? (data.resultat_net / data.chiffre_affaires * 100).toFixed(2)
    : 0;

  try {
    console.log("🤖 Appel à l'API Gemini avec les données:", data);
    const prompt = buildFinancialPrompt(data);
    console.log("📝 Prompt généré:", prompt.substring(0, 200) + "...");

    const model = genAI.getGenerativeModel({
      model: "gemini-3-flash-preview",
    });

    console.log("📡 Appel à l'API Gemini...");
    const result = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 4096,
      },
    });

    const generatedText = result.response.text();
    console.log("✅ Réponse reçue de Gemini:", generatedText.substring(0, 200) + "...");

    try {
      const jsonMatch = generatedText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.warn("⚠️ Aucun JSON trouvé dans la réponse, retour en texte brut");
        throw new Error("Format JSON non trouvé dans la réponse");
      }

      const jsonString = jsonMatch[0];
      console.log("🔍 JSON extrait:", jsonString.substring(0, 200) + "...");
      const reportJson = JSON.parse(jsonString);

      // Normaliser les clés (Gemini peut renvoyer des variantes)
      const get = (obj, ...keys) => {
        for (const k of keys) {
          const v = obj?.[k];
          if (v !== undefined && v !== null) return v;
        }
        return undefined;
      };
      const perf = reportJson.performance || reportJson.Performance || {};
      const formattedReport = {
        resumeExecutif: get(reportJson, "resumeExecutif", "resume_executif", "résuméExécutif") ?? reportJson.resumeExecutif ?? "—",
        performance: {
          analyse: get(perf, "analyse", "Analyse") ?? perf.analyse ?? "—",
          chiffreAffaires: perf.chiffreAffaires ?? perf.chiffre_affaires ?? data.chiffre_affaires,
          resultatNet: perf.resultatNet ?? perf.resultat_net ?? data.resultat_net,
          marge: perf.marge ?? calculatedMargin,
          charges: perf.charges ?? data.charges,
          tresorerie: perf.tresorerie ?? data.tresorerie,
          dettes: perf.dettes ?? data.dettes,
        },
        situationFinanciere: get(reportJson, "situationFinanciere", "situation_financiere", "situationFinancière") ?? reportJson.situationFinanciere ?? "—",
        perspectives: get(reportJson, "perspectives", "Perspectives") ?? reportJson.perspectives ?? "—",
        conclusion: get(reportJson, "conclusion", "Conclusion") ?? reportJson.conclusion ?? "—",
        metadata: {
          entreprise: data.entreprise,
          secteur: data.secteur,
          periode: data.periode,
          devise: data.devise,
          generatedAt: new Date().toISOString(),
          model: "gemini-3-flash-preview",
        },
      };

      console.log("🎯 Rapport JSON final généré");
      return formattedReport;
    } catch (parseError) {
      console.error("❌ Erreur de parsing JSON:", parseError);
      console.log("📄 Texte complet reçu:", generatedText);
      // Extraire les champs texte du JSON tronqué pour garder les vraies analyses dans le PDF
      const extractJsonString = (raw, key) => {
        const keys = [key, key.replace(/([A-Z])/g, "_$1").toLowerCase().replace(/^_/, "")];
        for (const k of keys) {
          const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const regex = new RegExp(`"${escaped}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`, "s");
          const m = raw.match(regex);
          if (m && m[1]) return m[1].replace(/\\(.)/g, "$1").trim();
        }
        return "";
      };
      const rawMatch = generatedText.match(/\{[\s\S]*\}/);
      const raw = rawMatch ? rawMatch[0] : generatedText;
      const resumeExtract = extractJsonString(raw, "resumeExecutif");
      const analyseExtract = extractJsonString(raw, "analyse");
      const situationExtract = extractJsonString(raw, "situationFinanciere");
      const perspectivesExtract = extractJsonString(raw, "perspectives");
      const conclusionExtract = extractJsonString(raw, "conclusion");

      return {
        resumeExecutif: resumeExtract || "Analyse financière générée par IA. Une partie du rapport a été tronquée.",
        performance: {
          analyse: analyseExtract || "L'analyse détaillée n'a pas pu être extraite (réponse tronquée).",
          chiffreAffaires: data.chiffre_affaires,
          resultatNet: data.resultat_net,
          marge: calculatedMargin,
          charges: data.charges,
          tresorerie: data.tresorerie,
          dettes: data.dettes,
        },
        situationFinanciere: situationExtract || "Données non disponibles (réponse tronquée).",
        perspectives: perspectivesExtract || "Données non disponibles (réponse tronquée).",
        conclusion: conclusionExtract || "Veuillez régénérer le rapport si besoin.",
        metadata: {
          entreprise: data.entreprise,
          secteur: data.secteur,
          periode: data.periode,
          devise: data.devise,
          generatedAt: new Date().toISOString(),
          note: "Extraction depuis JSON tronqué",
        },
      };
    }
  } catch (error) {
    console.error("💥 Erreur dans generateFinancialReport:", error);
    const msg = error.message || "";
    if (msg.includes("API key") || msg.includes("API_KEY_INVALID") || msg.includes("400")) {
      throw new Error(
        "Clé API Gemini invalide ou révoquée. " +
        "Vérifiez : 1) que la clé dans .env est correcte (sans espaces/guillemets en trop), " +
        "2) que l'API Generative Language est activée sur https://aistudio.google.com/apikey ou Google Cloud."
      );
    }
    if (msg.includes("quota") || msg.includes("429")) {
      throw new Error("Quota Gemini dépassé. Réessayez plus tard ou vérifiez vos limites sur Google AI Studio.");
    }
    return {
      resumeExecutif: "Erreur lors de la génération du rapport.",
      performance: {
        analyse: "L'analyse n'a pas pu être générée. Erreur: " + error.message,
        chiffreAffaires: data.chiffre_affaires,
        resultatNet: data.resultat_net,
        marge: data.chiffre_affaires > 0 ? (data.resultat_net / data.chiffre_affaires * 100).toFixed(2) : 0,
        charges: data.charges,
        tresorerie: data.tresorerie,
        dettes: data.dettes,
      },
      situationFinanciere: "Données non disponibles.",
      perspectives: "Données non disponibles.",
      conclusion: "Veuillez réessayer ou vérifier votre connexion.",
      metadata: {
        entreprise: data.entreprise,
        secteur: data.secteur,
        periode: data.periode,
        devise: data.devise,
        generatedAt: new Date().toISOString(),
        error: true,
        errorMessage: error.message,
      },
    };
  }
}
