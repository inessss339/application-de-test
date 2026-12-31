/* Modules fournis au premier lancement. */
(function (racine, exemples) {
  if (typeof module === "object" && module.exports) module.exports = exemples;
  else racine.EXEMPLES = exemples;
})(typeof self !== "undefined" ? self : this, [
  {
    nom: "Authentification",
    description: "Connexion d'un utilisateur, avec blocage du compte après trois échecs.",
    hypotheses: [
      "connecté → identifiant ∧ motDePasse",
      "troisÉchecs → bloqué",
      "bloqué → ¬connecté",
    ],
    propositions: [
      "troisÉchecs → ¬connecté",
      "connecté → motDePasse",
      "identifiant ∧ motDePasse → connecté",
    ],
  },
  {
    nom: "Paiement",
    description: "Validation d'une commande selon la carte et le solde du client.",
    hypotheses: [
      "commandeValidée → paiementAccepté",
      "paiementAccepté ↔ carteValide ∧ soldeSuffisant",
      "¬carteValide → erreur",
    ],
    propositions: [
      "commandeValidée → soldeSuffisant",
      "¬carteValide → erreur ∧ ¬commandeValidée",
      "commandeValidée ∧ ¬carteValide",
      "erreur → ¬carteValide",
    ],
  },
  {
    nom: "Ascenseur",
    description: "Règles de sécurité entre la porte, le moteur et l'alarme.",
    hypotheses: ["enMouvement → porteFermée", "alarme → ¬enMouvement"],
    propositions: ["¬(enMouvement ∧ ¬porteFermée)", "enMouvement → porteFermée ∧ ¬alarme", "porteFermée → enMouvement"],
  },
  {
    nom: "Lois de la logique",
    description: "Sans hypothèse : une proposition prouvée ici est une tautologie.",
    hypotheses: [],
    propositions: ["¬(p ∧ q) ↔ ¬p ∨ ¬q", "(p → q) ↔ (¬q → ¬p)", "((p → q) → p) → p", "(p → q) → (q → p)", "p ∧ ¬p"],
  },
]);
