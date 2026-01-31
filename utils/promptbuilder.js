export function buildFinancialPrompt(data) {
  return `
Tu es un analyste financier professionnel.
Génère un rapport financier clair, structuré et professionnel.

Entreprise : ${data.entreprise}
Secteur : ${data.secteur}
Période : ${data.periode}
Devise : ${data.devise}

Données financières :
- Chiffre d'affaires : ${data.chiffre_affaires}
- Charges : ${data.charges}
- Résultat net : ${data.resultat_net}
- Trésorerie : ${data.tresorerie}
- Dettes : ${data.dettes}

Événements clés :
${data.evenements_cles}

Structure obligatoire :
1. Résumé exécutif
2. Performance financière
3. Situation financière
4. Perspectives
5. Conclusion
`;
}
