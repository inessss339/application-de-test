/*
 * Tests du moteur. Les mêmes tests s'exécutent dans l'application
 * (page « Tests automatisés ») et en ligne de commande (npm test).
 * Auteure : Ines Draoui
 */
(function (racine, fabrique) {
  if (typeof module === "object" && module.exports) {
    module.exports = fabrique(require("../js/logique.js"), require("../js/exemples.js"));
  } else racine.CAS_DE_TEST = fabrique(racine.Logique, racine.EXEMPLES);
})(typeof self !== "undefined" ? self : this, function (L, EXEMPLES) {
  "use strict";

  function egal(obtenu, attendu, contexte = "") {
    const o = JSON.stringify(obtenu), a = JSON.stringify(attendu);
    if (o !== a) throw new Error(`${contexte ? contexte + " : " : ""}attendu ${a}, obtenu ${o}`);
  }
  const canon = (t) => L.ecrire(L.analyser(t));
  const verdict = (h, p) => L.verifier(h.map(L.analyser), L.analyser(p)).verdict;
  function erreur(texte, position) {
    try { L.analyser(texte); }
    catch (e) {
      if (!(e instanceof L.ErreurSyntaxe)) throw e;
      return egal(e.position, position, `position de l'erreur dans « ${texte} »`);
    }
    throw new Error(`« ${texte} » aurait dû être refusée`);
  }

  // Générateur pseudo-aléatoire à graine fixe : les tests sont reproductibles.
  function hasard(graine) {
    return () => {
      graine = (graine + 0x6d2b79f5) | 0;
      let t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function formuleAuHasard(r, profondeur) {
    if (profondeur === 0 || r() < 0.15) {
      const x = r();
      if (x < 0.04) return { type: "vrai" };
      if (x < 0.08) return { type: "faux" };
      return { type: "var", nom: "pqrs"[Math.floor(r() * 4)] };
    }
    const type = ["non", "et", "ou", "implique", "ssi", "xor"][Math.floor(r() * 6)];
    const a = formuleAuHasard(r, profondeur - 1);
    return type === "non" ? L.non(a) : { type, a, b: formuleAuHasard(r, profondeur - 1) };
  }

  const cas = [];
  const test = (groupe, nom, executer) => cas.push({ groupe, nom, executer });

  const S = "Lecture des formules";
  test(S, "Les écritures clavier, les mots et les symboles sont équivalents", () => {
    for (const t of ["!a & b -> c", "~a && b => c", "non a et b implique c", "¬a ∧ b → c"]) egal(canon(t), "¬a ∧ b → c");
    egal(canon("a <-> b | c ^ d"), "a ↔ b ∨ c ⊕ d");
  });
  test(S, "Les priorités des connecteurs sont respectées", () => {
    egal(L.analyser("a ou b et c"), L.analyser("a ou (b et c)"));
    egal(L.analyser("a -> b <-> c"), L.analyser("(a -> b) <-> c"));
    egal(L.analyser("non a et b"), L.analyser("(non a) et b"));
  });
  test(S, "L'implication est associative à droite", () => {
    egal(L.analyser("a -> b -> c"), L.analyser("a -> (b -> c)"));
    egal(canon("(a -> b) -> c"), "(a → b) → c");
  });
  test(S, "Les noms accentués sont acceptés", () => egal(canon("troisÉchecs -> bloqué"), "troisÉchecs → bloqué"));
  test(S, "Un nom peut commencer par un mot réservé", () => egal(canon("nonce ou etat"), "nonce ∨ etat"));
  test(S, "Embellir conserve les parenthèses saisies", () => egal(L.embellir("(a&b)->!(c)"), "(a ∧ b) → ¬(c)"));
  test(S, "Les erreurs de syntaxe sont localisées", () => {
    erreur("", 0); erreur("a ->", 4); erreur("(a & b", 0); erreur("a b", 2);
    erreur("a & | b", 4); erreur("a)", 1); erreur("a $ b", 2); erreur("a non b", 2);
  });

  const V = "Verdicts";
  test(V, "Modus ponens est prouvé", () => egal(verdict(["p -> q", "p"], "q"), "prouvee"));
  test(V, "Modus tollens est prouvé", () => egal(verdict(["p -> q", "!q"], "!p"), "prouvee"));
  test(V, "Le syllogisme est prouvé", () => egal(verdict(["p -> q", "q -> r"], "p -> r"), "prouvee"));
  test(V, "Affirmer le conséquent n'est pas garanti", () => {
    const r = L.verifier(["p -> q", "q"].map(L.analyser), L.analyser("p"));
    egal(r.verdict, "non_garantie");
    egal(r.contreExemple, { p: false, q: true });
  });
  test(V, "Une contradiction est impossible", () => egal(verdict([], "p & !p"), "impossible"));
  test(V, "Des hypothèses contradictoires sont signalées", () => egal(verdict(["p", "!p"], "q"), "incoherent"));
  test(V, "Les lois classiques sont des tautologies", () => {
    for (const loi of ["p | !p", "!(p & q) <-> !p | !q", "!(p | q) <-> !p & !q", "(p -> q) <-> (!q -> !p)",
      "((p -> q) -> p) -> p", "p & (q | r) <-> p & q | p & r", "(p ^ q) <-> !(p <-> q)"]) egal(verdict([], loi), "prouvee", loi);
  });
  test(V, "Une chaîne de 40 implications est prouvée", () => {
    const h = Array.from({ length: 40 }, (_, i) => `x${i} -> x${i + 1}`);
    egal(verdict(h, "x0 -> x40"), "prouvee");
  });

  const M = "Modules";
  test(M, "Une hypothèse mal écrite suspend la vérification", () => {
    const r = L.verifierModule({ hypotheses: ["p ->"], propositions: ["p"] });
    egal(r.propositions[0].verdict, "bloquee");
  });
  test(M, "Les lignes vides sont ignorées", () => {
    const r = L.verifierModule({ hypotheses: ["", "p"], propositions: ["p", " "] });
    egal(r.propositions.map((p) => p.verdict), ["prouvee", "vide"]);
  });
  test(M, "Les modules d'exemple donnent les verdicts attendus", () => {
    egal(EXEMPLES.map((m) => L.verifierModule(m).propositions.map((p) => p.verdict)), [
      ["prouvee", "prouvee", "non_garantie"],
      ["prouvee", "prouvee", "impossible", "non_garantie"],
      ["prouvee", "prouvee", "non_garantie"],
      ["prouvee", "prouvee", "prouvee", "non_garantie", "impossible"],
    ]);
  });

  const C = "Contrôle croisé";
  test(C, "Relire une formule écrite redonne la même formule (500 au hasard)", () => {
    const r = hasard(7);
    for (let i = 0; i < 500; i++) {
      const f = formuleAuHasard(r, 4);
      egal(L.analyser(L.ecrire(f)), f, L.ecrire(f));
    }
  });
  test(C, "Recherche, table de vérité et arbre de preuve concordent (500 au hasard)", () => {
    const r = hasard(42);
    let arbres = 0;
    for (let i = 0; i < 500; i++) {
      const h = [formuleAuHasard(r, 2)], p = formuleAuHasard(r, 3);
      const nom = `${L.ecrire(h[0])} ⊨ ${L.ecrire(p)}`;
      const lignes = L.tableDeVerite(h, p).lignes.filter((l) => l.admissible);
      const attendu = !lignes.length ? "incoherent" : lignes.every((l) => l.resultat) ? "prouvee"
        : lignes.some((l) => l.resultat) ? "non_garantie" : "impossible";
      const resultat = L.verifier(h, p);
      egal(resultat.verdict, attendu, nom);
      if (resultat.contreExemple) {
        egal([L.evaluer(h[0], resultat.contreExemple), L.evaluer(p, resultat.contreExemple)], [true, false], nom);
      }
      const arbre = L.arbreDePreuve([...h, L.non(p)].map((formule) => ({ formule, origine: "" })));
      if (!arbre) continue;
      arbres++;
      egal(arbre.etat === "ferme", attendu === "prouvee" || attendu === "incoherent", nom);
    }
    if (arbres < 400) throw new Error(`trop peu d'arbres comparés : ${arbres}`);
  });

  /** Exécute tous les tests et renvoie leurs résultats. */
  function executerTout() {
    return cas.map(({ groupe, nom, executer }) => {
      const debut = performance.now();
      let echec = null;
      try { executer(); } catch (e) { echec = e.message; }
      return { groupe, nom, echec, duree: performance.now() - debut };
    });
  }
  return { cas, executerTout };
});
