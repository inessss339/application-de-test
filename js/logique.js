/*
 * Moteur de logique propositionnelle.
 * Fonctionne dans le navigateur (window.Logique) et dans Node (require).
 * Auteure : Ines Draoui
 */
(function (racine, fabrique) {
  if (typeof module === "object" && module.exports) module.exports = fabrique();
  else racine.Logique = fabrique();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const LONGUEUR_MAX = 500;
  const MAX_ETAPES = 200000;
  const MAX_NOEUDS_ARBRE = 160;
  const MAX_VARIABLES_TABLE = 8;

  class ErreurSyntaxe extends Error {
    constructor(message, position) {
      super(message);
      this.name = "ErreurSyntaxe";
      this.position = position;
    }
  }

  // ---------------------------------------------------------------- Lexique

  // Les symboles les plus longs passent en premier.
  const SYMBOLES = [
    ["<->", "ssi"], ["<=>", "ssi"], ["↔", "ssi"], ["⇔", "ssi"],
    ["->", "implique"], ["=>", "implique"], ["→", "implique"], ["⇒", "implique"],
    ["&&", "et"], ["&", "et"], ["∧", "et"],
    ["||", "ou"], ["|", "ou"], ["∨", "ou"],
    ["⊕", "xor"], ["^", "xor"],
    ["¬", "non"], ["!", "non"], ["~", "non"],
    ["⊤", "vrai"], ["⊥", "faux"],
    ["(", "("], [")", ")"],
  ];

  const MOTS = new Map([
    ["non", "non"], ["not", "non"], ["et", "et"], ["and", "et"],
    ["ou", "ou"], ["or", "ou"], ["xor", "xor"],
    ["implique", "implique"], ["ssi", "ssi"], ["iff", "ssi"],
    ["vrai", "vrai"], ["true", "vrai"], ["faux", "faux"], ["false", "faux"],
  ]);

  const AFFICHAGE = {
    non: "¬", et: "∧", ou: "∨", xor: "⊕", implique: "→", ssi: "↔",
    vrai: "⊤", faux: "⊥", "(": "(", ")": ")",
  };

  function decouper(texte) {
    if (texte.length > LONGUEUR_MAX) {
      throw new ErreurSyntaxe(`Formule trop longue (${LONGUEUR_MAX} caractères au maximum).`, LONGUEUR_MAX);
    }
    const jetons = [];
    let i = 0;
    while (i < texte.length) {
      if (/\s/.test(texte[i])) { i++; continue; }
      const symbole = SYMBOLES.find(([s]) => texte.startsWith(s, i));
      if (symbole) {
        jetons.push({ type: symbole[1], position: i });
        i += symbole[0].length;
        continue;
      }
      const mot = /^\p{L}[\p{L}\p{M}\p{N}_]*/u.exec(texte.slice(i));
      if (!mot) {
        throw new ErreurSyntaxe(`Caractère « ${String.fromCodePoint(texte.codePointAt(i))} » inattendu.`, i);
      }
      const type = MOTS.get(mot[0].toLowerCase());
      jetons.push(type ? { type, position: i } : { type: "var", nom: mot[0].normalize("NFC"), position: i });
      i += mot[0].length;
    }
    return jetons;
  }

  /** Remplace les écritures clavier (->, &, non…) par les symboles logiques. */
  function embellir(texte) {
    let sortie = "";
    let precedent = null;
    for (const jeton of decouper(texte)) {
      const colle = !precedent || precedent === "(" || precedent === "non" || jeton.type === ")";
      sortie += (colle ? "" : " ") + (jeton.type === "var" ? jeton.nom : AFFICHAGE[jeton.type]);
      precedent = jeton.type;
    }
    return sortie;
  }

  // ------------------------------------------------------- Analyse syntaxique

  // Du moins prioritaire au plus prioritaire.
  const PRIORITE = { ssi: 1, implique: 2, ou: 3, xor: 4, et: 5, non: 6 };

  const non = (a) => ({ type: "non", a });
  const binaire = (type, a, b) => ({ type, a, b });

  function analyser(texte) {
    const jetons = decouper(texte);
    let i = 0;
    if (!jetons.length) throw new ErreurSyntaxe("Écrivez une formule.", 0);

    const nommer = (j) => (j.type === "var" ? j.nom : AFFICHAGE[j.type]);

    function primaire() {
      const jeton = jetons[i];
      if (!jeton) throw new ErreurSyntaxe("La formule est incomplète : il manque un terme à la fin.", texte.length);
      i++;
      if (jeton.type === "var") return { type: "var", nom: jeton.nom };
      if (jeton.type === "vrai" || jeton.type === "faux") return { type: jeton.type };
      if (jeton.type === "non") return non(primaire());
      if (jeton.type === "(") {
        const interieur = expression(1);
        if (!jetons[i]) throw new ErreurSyntaxe("Parenthèse ouverte mais jamais fermée.", jeton.position);
        if (jetons[i].type !== ")") throw new ErreurSyntaxe(`Il manque un connecteur avant « ${nommer(jetons[i])} ».`, jetons[i].position);
        i++;
        return interieur;
      }
      throw new ErreurSyntaxe(`Il manque un terme avant « ${nommer(jeton)} ».`, jeton.position);
    }

    function expression(minimum) {
      let gauche = primaire();
      while (jetons[i] && jetons[i].type !== "non" && PRIORITE[jetons[i].type] >= minimum) {
        const type = jetons[i++].type;
        // L'implication est associative à droite : a → b → c = a → (b → c).
        const droite = expression(type === "implique" ? PRIORITE[type] : PRIORITE[type] + 1);
        gauche = binaire(type, gauche, droite);
      }
      return gauche;
    }

    const formule = expression(1);
    if (jetons[i]) {
      const reste = jetons[i];
      throw new ErreurSyntaxe(
        reste.type === ")" ? "Parenthèse fermée sans avoir été ouverte." : `Il manque un connecteur avant « ${nommer(reste)} ».`,
        reste.position
      );
    }
    return formule;
  }

  function ecrire(f) {
    if (f.type === "var") return f.nom;
    if (f.type === "vrai" || f.type === "faux") return AFFICHAGE[f.type];
    if (f.type === "non") return "¬" + (f.a.b ? `(${ecrire(f.a)})` : ecrire(f.a));
    const p = PRIORITE[f.type];
    const proteger = (enfant, cote) => {
      if (!enfant.b) return ecrire(enfant);
      const pe = PRIORITE[enfant.type];
      const coteNaturel = f.type === "implique" ? "droite" : "gauche";
      return pe > p || (pe === p && cote === coteNaturel) ? ecrire(enfant) : `(${ecrire(enfant)})`;
    };
    return `${proteger(f.a, "gauche")} ${AFFICHAGE[f.type]} ${proteger(f.b, "droite")}`;
  }

  function variables(formules) {
    const noms = new Set();
    const pile = [...formules].reverse();
    while (pile.length) {
      const f = pile.pop();
      if (f.type === "var") noms.add(f.nom);
      if (f.b) pile.push(f.b);
      if (f.a) pile.push(f.a);
    }
    return [...noms];
  }

  // -------------------------------------------------------------- Sémantique

  /** Évalue une formule. Renvoie null si les valeurs connues ne suffisent pas. */
  function evaluer(f, valeurs) {
    switch (f.type) {
      case "vrai": return true;
      case "faux": return false;
      case "var": return Object.hasOwn(valeurs, f.nom) ? valeurs[f.nom] : null;
      case "non": { const a = evaluer(f.a, valeurs); return a === null ? null : !a; }
    }
    const a = evaluer(f.a, valeurs);
    const b = evaluer(f.b, valeurs);
    switch (f.type) {
      case "et": return a === false || b === false ? false : a === null || b === null ? null : true;
      case "ou": return a === true || b === true ? true : a === null || b === null ? null : false;
      case "implique": return a === false || b === true ? true : a === null || b === null ? null : false;
      case "ssi": return a === null || b === null ? null : a === b;
      case "xor": return a === null || b === null ? null : a !== b;
    }
    throw new Error("Type de formule inconnu : " + f.type);
  }

  /**
   * Cherche des valeurs qui rendent toutes les formules vraies, par essais
   * successifs, en abandonnant une piste dès qu'une formule devient fausse.
   * Renvoie { modele } ou { modele: null }, ou { abandon: true }.
   */
  function chercherModele(formules) {
    const noms = variables(formules);
    const valeurs = Object.create(null);
    let etapes = 0;
    let abandon = false;

    function explorer(rang) {
      if (++etapes > MAX_ETAPES) { abandon = true; return false; }
      let toutesVraies = true;
      for (const f of formules) {
        const v = evaluer(f, valeurs);
        if (v === false) return false;
        if (v === null) toutesVraies = false;
      }
      if (toutesVraies) {
        for (const nom of noms) if (!Object.hasOwn(valeurs, nom)) valeurs[nom] = false;
        return true;
      }
      for (const essai of [true, false]) {
        valeurs[noms[rang]] = essai;
        if (explorer(rang + 1)) return true;
        delete valeurs[noms[rang]];
        if (abandon) return false;
      }
      return false;
    }

    const trouve = explorer(0);
    if (abandon) return { modele: null, abandon: true };
    return { modele: trouve ? Object.fromEntries(noms.map((n) => [n, valeurs[n]])) : null, abandon: false };
  }

  function tableDeVerite(hypotheses, proposition) {
    const noms = variables([...hypotheses, proposition]);
    if (noms.length > MAX_VARIABLES_TABLE) return null;
    const lignes = [];
    for (let k = 0; k < 2 ** noms.length; k++) {
      const valeurs = Object.create(null);
      noms.forEach((nom, i) => { valeurs[nom] = !((k >> (noms.length - 1 - i)) & 1); });
      const h = hypotheses.map((f) => evaluer(f, valeurs));
      lignes.push({ valeurs, hypotheses: h, admissible: h.every(Boolean), resultat: evaluer(proposition, valeurs) });
    }
    return { noms, lignes };
  }

  // ------------------------------------------------ Méthode des tableaux

  /** Décompose une formule en branches ; chaque branche est une liste de formules. */
  function decomposer(f) {
    if (f.type === "et") return [[f.a, f.b]];
    if (f.type === "ou") return [[f.a], [f.b]];
    if (f.type === "implique") return [[non(f.a)], [f.b]];
    if (f.type === "ssi") return [[f.a, f.b], [non(f.a), non(f.b)]];
    if (f.type === "xor") return [[f.a, non(f.b)], [non(f.a), f.b]];
    if (f.type === "non") {
      const g = f.a;
      if (g.type === "non") return [[g.a]];
      if (g.type === "et") return [[non(g.a)], [non(g.b)]];
      if (g.type === "ou") return [[non(g.a), non(g.b)]];
      if (g.type === "implique") return [[g.a, non(g.b)]];
      if (g.type === "ssi") return [[g.a, non(g.b)], [non(g.a), g.b]];
      if (g.type === "xor") return [[g.a, g.b], [non(g.a), non(g.b)]];
    }
    return null; // littéral ou constante
  }

  const cleOpposee = (f) => (f.type === "non" ? ecrire(f.a) : ecrire(non(f)));

  /**
   * Construit l'arbre de preuve. Toutes les branches fermées = formules
   * incompatibles entre elles. Renvoie null si l'arbre dépasse la limite.
   * depart : [{ formule, origine }]
   */
  function arbreDePreuve(depart) {
    let numero = 0;
    let noeuds = 0;

    function construire(nouvelles, presentesParent, attenteParent) {
      if (++noeuds > MAX_NOEUDS_ARBRE) throw new RangeError("arbre trop grand");
      const presentes = new Map(presentesParent);
      const attente = [...attenteParent];
      const noeud = { lignes: [], enfants: [], etat: null, conflit: null };

      function ajouter({ formule, origine }) {
        const cle = ecrire(formule);
        if (presentes.has(cle)) return;
        const n = ++numero;
        noeud.lignes.push({ n, texte: cle, origine });
        presentes.set(cle, n);
        const oppose = cleOpposee(formule);
        if (presentes.has(oppose)) noeud.conflit = [presentes.get(oppose), n];
        else if (cle === "⊥" || cle === "¬⊤") noeud.conflit = [n];
        const branches = decomposer(formule);
        if (branches) attente.push({ n, branches });
      }

      let aAjouter = nouvelles;
      for (;;) {
        for (const ligne of aAjouter.splice(0)) {
          ajouter(ligne);
          if (noeud.conflit) { noeud.etat = "ferme"; return noeud; }
        }
        if (!attente.length) { noeud.etat = "ouvert"; return noeud; }
        // On choisit la règle qui laisse le moins de branches vivantes :
        // l'arbre reste petit. Une règle déjà satisfaite sur la branche
        // n'apporte rien : on la retire.
        let meilleur = -1;
        let cout = Infinity;
        for (let i = 0; i < attente.length; i++) {
          const { branches } = attente[i];
          if (branches.some((b) => b.every((f) => presentes.has(ecrire(f))))) { attente.splice(i--, 1); continue; }
          const vivantes = branches.length === 1 ? -1
            : branches.filter((b) => !b.some((f) => presentes.has(cleOpposee(f)))).length;
          // À égalité, la formule la plus courte passe en premier.
          const total = vivantes + variables(branches.flat()).length / 1000;
          if (total < cout) { cout = total; meilleur = i; }
        }
        if (meilleur < 0) continue;
        const [choix] = attente.splice(meilleur, 1);
        const enLignes = (b) => b.map((formule) => ({ formule, origine: `de ${choix.n}` }));
        if (choix.branches.length === 1) { aAjouter = enLignes(choix.branches[0]); continue; }
        noeud.enfants = choix.branches.map((b) => construire(enLignes(b), presentes, attente));
        noeud.etat = noeud.enfants.every((e) => e.etat === "ferme") ? "ferme" : "ouvert";
        return noeud;
      }
    }

    try { return construire(depart, new Map(), []); }
    catch (e) { if (e instanceof RangeError) return null; throw e; }
  }

  // ------------------------------------------------------------ Vérification

  /**
   * Verdict d'une proposition sous des hypothèses :
   *   prouvee        vraie dans tous les cas permis par les hypothèses
   *   impossible     fausse dans tous ces cas
   *   non_garantie   vraie dans certains cas, fausse dans d'autres
   *   incoherent     les hypothèses se contredisent
   *   trop_complexe  limite de calcul atteinte
   */
  function verifier(hypotheses, proposition) {
    const base = chercherModele(hypotheses);
    if (base.abandon) return { verdict: "trop_complexe" };
    if (!base.modele) return { verdict: "incoherent" };
    const contre = chercherModele([...hypotheses, non(proposition)]);
    if (contre.abandon) return { verdict: "trop_complexe" };
    if (!contre.modele) return { verdict: "prouvee" };
    const exemple = chercherModele([...hypotheses, proposition]);
    if (exemple.abandon) return { verdict: "trop_complexe" };
    if (!exemple.modele) return { verdict: "impossible" };
    return { verdict: "non_garantie", contreExemple: contre.modele, exemple: exemple.modele };
  }

  /** Vérifie un module { hypotheses: [texte], propositions: [texte] }. */
  function verifierModule(mod) {
    const lire = (texte) => {
      if (!texte.trim()) return { texte, vide: true };
      try { return { texte, formule: analyser(texte) }; }
      catch (e) {
        if (!(e instanceof ErreurSyntaxe)) throw e;
        return { texte, erreur: e.message, position: e.position };
      }
    };
    const hypotheses = mod.hypotheses.map(lire);
    const bloque = hypotheses.some((h) => h.erreur);
    const valides = hypotheses.filter((h) => h.formule).map((h) => h.formule);
    const propositions = mod.propositions.map((texte) => {
      const p = lire(texte);
      if (p.vide) return { ...p, verdict: "vide" };
      if (p.erreur) return { ...p, verdict: "erreur" };
      if (bloque) return { ...p, verdict: "bloquee" };
      return { ...p, ...verifier(valides, p.formule) };
    });
    return { hypotheses, propositions };
  }

  return {
    ErreurSyntaxe, analyser, ecrire, embellir, variables, evaluer, non,
    chercherModele, tableDeVerite, arbreDePreuve, verifier, verifierModule,
    MAX_VARIABLES_TABLE,
  };
});
