/*
 * Interface de l'Application de Test.
 * Auteure : Ines Draoui
 */
(function () {
  "use strict";
  const L = window.Logique;
  const CLE = "application-de-test";
  const $ = (id) => document.getElementById(id);

  const VERDICTS = {
    prouvee: { court: "Prouvée", ton: "bon", titre: "Proposition prouvée" },
    non_garantie: { court: "Non garantie", ton: "moyen", titre: "Proposition non garantie" },
    impossible: { court: "Impossible", ton: "mauvais", titre: "Proposition impossible" },
    incoherent: { court: "Hypothèses incohérentes", ton: "mauvais", titre: "Les hypothèses se contredisent" },
    trop_complexe: { court: "Trop complexe", ton: "moyen", titre: "Vérification trop complexe" },
    erreur: { court: "À corriger", ton: "mauvais", titre: "Formule à corriger" },
    bloquee: { court: "En attente", ton: "", titre: "Vérification en attente" },
    vide: { court: "Vide", ton: "", titre: "Aucune formule" },
  };

  // ------------------------------------------------------------ Utilitaires

  /** Crée un élément. Le texte passe toujours par des nœuds texte, jamais par du HTML. */
  function el(balise, attributs = {}, ...enfants) {
    const e = document.createElement(balise);
    for (const [cle, valeur] of Object.entries(attributs)) {
      if (cle.startsWith("on")) e.addEventListener(cle.slice(2), valeur);
      else if (valeur === true) e.setAttribute(cle, "");
      else if (valeur !== false && valeur != null) e.setAttribute(cle, valeur);
    }
    e.append(...enfants.flat().filter((x) => x != null));
    return e;
  }

  let minuterie;
  function annoncer(texte, annuler) {
    const zone = $("annonce");
    zone.replaceChildren(el("span", {}, texte));
    if (annuler) zone.append(el("button", { type: "button", onclick: () => { zone.classList.remove("visible"); annuler(); } }, "Annuler"));
    zone.classList.add("visible");
    clearTimeout(minuterie);
    minuterie = setTimeout(() => zone.classList.remove("visible"), annuler ? 8000 : 4000);
  }

  function telecharger(nom, contenu, type) {
    const url = URL.createObjectURL(new Blob([contenu], { type }));
    el("a", { href: url, download: nom }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ------------------------------------------------------------------- État

  /** Vérifie la forme des données lues. Renvoie null si elles sont invalides. */
  function lireModules(donnees) {
    const textes = (t) => Array.isArray(t) && t.every((x) => typeof x === "string");
    if (!Array.isArray(donnees)) return null;
    if (!donnees.every((m) => m && typeof m.nom === "string" && textes(m.hypotheses) && textes(m.propositions))) return null;
    return donnees.map((m) => ({
      nom: m.nom,
      description: typeof m.description === "string" ? m.description : "",
      hypotheses: [...m.hypotheses],
      propositions: [...m.propositions],
    }));
  }

  function charger() {
    try {
      const modules = lireModules(JSON.parse(localStorage.getItem(CLE)));
      if (modules) return modules;
    } catch { /* stockage absent ou illisible : on repart des exemples */ }
    return lireModules(window.EXEMPLES);
  }

  let modules = charger();
  let actif = 0;
  let choisie = 0;
  let onglet = "arbre";
  let page = "module";
  let resultats = null;
  let dernierChamp = null;

  function enregistrer() {
    try { localStorage.setItem(CLE, JSON.stringify(modules)); } catch { /* l'application reste utilisable */ }
  }

  // -------------------------------------------------------- Barre latérale

  function dessinerListe() {
    $("liste-modules").replaceChildren(...modules.map((m, i) => {
      const verdicts = L.verifierModule(m).propositions.map((p) => VERDICTS[p.verdict]);
      const resume = `${verdicts.filter((v) => v === VERDICTS.prouvee).length} sur ${verdicts.length} prouvées`;
      return el("li", {}, el("button", {
        type: "button", class: "lien-module", title: resume,
        "aria-current": String(page === "module" && i === actif),
        onclick: () => ouvrir(i),
      },
      el("span", {}, m.nom || "Module sans nom"),
      el("span", { class: "pastilles", role: "img", "aria-label": resume },
        verdicts.slice(0, 6).map((v) => el("span", { class: `pastille ${v.ton}` })))));
    }));
    $("ouvrir-tests").setAttribute("aria-current", String(page === "tests"));
  }

  function ouvrir(i) {
    page = "module"; actif = i; choisie = 0;
    dessiner();
  }

  // ---------------------------------------------------------------- Édition

  const CONNECTEURS = [["¬", "non"], ["∧", "et"], ["∨", "ou"], ["⊕", "ou exclusif"], ["→", "implique"], ["↔", "équivaut"], ["( )", "groupe"]];

  function inserer(symbole) {
    const champ = dernierChamp && dernierChamp.isConnected ? dernierChamp : document.querySelector("[data-liste=propositions] input");
    if (!champ) return annoncer("Ajoutez d'abord une proposition.");
    const { selectionStart: d, selectionEnd: f, value } = champ;
    if (symbole === "( )") {
      champ.setRangeText(`(${value.slice(d, f)})`, d, f, "end");
      if (d === f) champ.setSelectionRange(d + 1, d + 1);
    } else {
      const avant = symbole !== "¬" && d > 0 && value[d - 1] !== " " ? " " : "";
      champ.setRangeText(avant + symbole + (symbole === "¬" ? "" : " "), d, f, "end");
    }
    champ.focus();
    champ.dispatchEvent(new Event("input"));
  }

  function creerLigne(liste, i) {
    const estProposition = liste === "propositions";
    const repere = (estProposition ? "P" : "H") + (i + 1);
    const m = modules[actif];
    const champ = el("input", {
      type: "text", spellcheck: "false", autocomplete: "off", autocapitalize: "off", maxlength: "500",
      "aria-label": `${estProposition ? "Proposition" : "Hypothèse"} ${i + 1}`,
      "aria-describedby": `message-${repere}`,
      placeholder: estProposition ? "Exemple : p → q" : "Exemple : p ∧ q",
      onfocus: () => {
        dernierChamp = champ;
        if (estProposition && choisie !== i) { choisie = i; actualiser(); }
      },
      oninput: () => { m[liste][i] = champ.value; enregistrer(); actualiser(); },
      onchange: () => {
        try { L.analyser(champ.value); } catch { return; }
        champ.value = m[liste][i] = L.embellir(champ.value);
        enregistrer();
      },
      onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); champ.blur(); ajouterLigne(liste, i + 1); } },
    });
    champ.value = m[liste][i];
    return el("li", { class: "ligne" },
      el("span", { class: "repere", "aria-hidden": "true" }, repere),
      champ,
      estProposition
        ? el("button", { type: "button", class: "verdict", onclick: () => { choisie = i; actualiser(); document.querySelector(".tableau").scrollIntoView({ block: "nearest" }); } })
        : el("span"),
      el("button", { type: "button", class: "retirer", "aria-label": `Supprimer ${repere}`, title: "Supprimer", onclick: () => retirerLigne(liste, i) }, "×"),
      el("p", { class: "message", id: `message-${repere}`, hidden: true }));
  }

  function ajouterLigne(liste, position = modules[actif][liste].length) {
    modules[actif][liste].splice(position, 0, "");
    if (liste === "propositions") choisie = position;
    enregistrer(); dessiner();
    document.querySelectorAll(`[data-liste=${liste}] input`)[position].focus();
  }

  function retirerLigne(liste, i) {
    const m = modules[actif];
    const [texte] = m[liste].splice(i, 1);
    if (liste === "propositions" && choisie >= i) choisie = Math.max(0, choisie - 1);
    enregistrer(); dessiner();
    if (texte.trim()) annoncer("Ligne supprimée.", () => { m[liste].splice(i, 0, texte); enregistrer(); dessiner(); });
  }

  function supprimerModule() {
    const position = actif;
    const [m] = modules.splice(position, 1);
    actif = Math.max(0, position - 1); choisie = 0;
    enregistrer(); dessiner();
    annoncer(`Module « ${m.nom || "sans nom"} » supprimé.`, () => { modules.splice(position, 0, m); enregistrer(); ouvrir(position); });
  }

  function dessinerModule() {
    const m = modules[actif];
    if (!m) {
      return el("div", { class: "vide" }, el("h2", {}, "Aucun module"),
        el("p", {}, "Ajoutez un module, puis écrivez ses hypothèses et les propositions à vérifier."),
        el("button", { type: "button", class: "bouton", onclick: nouveauModule }, "Ajouter un module"), " ",
        el("button", { type: "button", class: "bouton discret", onclick: () => { modules = lireModules(window.EXEMPLES); enregistrer(); ouvrir(0); } }, "Charger les exemples"));
    }
    const nom = el("input", { class: "nom-module", "aria-label": "Nom du module", placeholder: "Nom du module", oninput: () => { m.nom = nom.value; enregistrer(); dessinerListe(); } });
    nom.value = m.nom;
    const description = el("textarea", { class: "description", rows: "2", "aria-label": "Description du module", placeholder: "Que fait ce module ?", oninput: () => { m.description = description.value; enregistrer(); } });
    description.value = m.description;

    const partie = (liste, titre, aide, bouton) => el("section", {},
      el("h3", {}, titre), el("p", { class: "aide" }, aide),
      el("ul", { "data-liste": liste }, m[liste].map((_, i) => creerLigne(liste, i))),
      el("button", { type: "button", class: "bouton discret", onclick: () => ajouterLigne(liste) }, bouton));

    return el("div", { class: "module" },
      el("div", { class: "edition" },
        el("div", { class: "entete-module" }, nom,
          el("button", { type: "button", class: "lien", onclick: supprimerModule }, "Supprimer")),
        description,
        el("div", { class: "palette", role: "group", "aria-label": "Insérer un connecteur" },
          CONNECTEURS.map(([s, n]) => el("button", { type: "button", onmousedown: (e) => e.preventDefault(), onclick: () => inserer(s) }, el("b", {}, s), n))),
        partie("hypotheses", "Hypothèses", "Les règles que le module respecte toujours.", "Ajouter une hypothèse"),
        partie("propositions", "Propositions à vérifier", "Ce que ces règles doivent garantir. Le verdict se met à jour pendant la saisie.", "Ajouter une proposition")),
      el("section", { class: "tableau", "aria-label": "Preuve" }, el("div", { class: "tableau-interieur" })));
  }

  /** Met à jour les verdicts et la preuve sans recréer les champs en cours de saisie. */
  function actualiser() {
    dessinerListe();
    const m = modules[actif];
    if (page !== "module" || !m) return;
    resultats = L.verifierModule(m);
    for (const liste of ["hypotheses", "propositions"]) {
      document.querySelectorAll(`[data-liste=${liste}] > li`).forEach((li, i) => {
        const r = resultats[liste][i];
        const message = li.querySelector(".message");
        message.hidden = !r.erreur;
        message.replaceChildren(r.erreur || "");
        const fautif = r.erreur ? [...r.texte.slice(r.position)].slice(0, 1).join("").trim() : "";
        if (fautif) message.append(" Position : ", r.texte.slice(Math.max(0, r.position - 8), r.position), el("mark", {}, fautif));
        li.querySelector("input").setAttribute("aria-invalid", String(Boolean(r.erreur)));
        if (liste === "propositions") {
          const v = VERDICTS[r.verdict];
          const bouton = li.querySelector(".verdict");
          bouton.className = `verdict ${v.ton}`;
          bouton.textContent = v.court;
          bouton.setAttribute("aria-label", `P${i + 1} : ${v.court}. Voir la preuve`);
          li.classList.toggle("choisie", i === choisie);
        }
      });
    }
    document.querySelector(".tableau-interieur").replaceChildren(...dessinerPreuve());
    ajusterArbre();
  }

  /** Réduit un arbre trop large (jusqu'à 80 %), puis centre la vue sur sa racine. */
  function ajusterArbre() {
    const arbre = document.querySelector(".arbre");
    if (!arbre) return;
    const cadre = arbre.parentElement;
    arbre.style.zoom = "1";
    arbre.style.zoom = String(Math.max(0.8, Math.min(1, cadre.clientWidth / arbre.scrollWidth)));
    const racine = arbre.querySelector(".etapes").getBoundingClientRect();
    const vue = cadre.getBoundingClientRect();
    cadre.scrollLeft += racine.left + racine.width / 2 - (vue.left + vue.width / 2);
  }

  // ----------------------------------------------------------------- Preuve

  function expliquer(p, nbHypotheses) {
    switch (p.verdict) {
      case "prouvee": return nbHypotheses ? "Elle est vraie dans tous les cas permis par les hypothèses." : "Elle est vraie dans tous les cas : c'est une tautologie.";
      case "non_garantie": return `Elle peut être fausse${nbHypotheses ? " alors que toutes les hypothèses sont respectées" : ""}. Contre-exemple :`;
      case "impossible": return nbHypotheses ? "Elle est fausse dans tous les cas permis par les hypothèses." : "Elle est fausse dans tous les cas : c'est une contradiction.";
      case "incoherent": return "Aucun cas ne respecte toutes les hypothèses à la fois. Corrigez-les : sinon, n'importe quelle proposition en découlerait.";
      case "trop_complexe": return "La limite de calcul est atteinte. Réduisez le nombre de variables ou découpez le module.";
      case "erreur": return p.erreur;
      case "bloquee": return "Une hypothèse contient une erreur. Corrigez-la pour lancer la vérification.";
      default: return "Écrivez une formule pour voir sa preuve ici.";
    }
  }

  function dessinerPreuve() {
    const p = resultats.propositions[choisie];
    if (!p) return [el("h2", {}, "Aucune proposition"), el("p", { class: "conclusion" }, "Ajoutez une proposition à vérifier pour voir sa preuve ici.")];
    const v = VERDICTS[p.verdict];
    const hyp = resultats.hypotheses.map((h, i) => ({ ...h, repere: `H${i + 1}` })).filter((h) => h.formule);
    const blocs = [
      el("h2", { class: "enonce" }, p.formule ? L.ecrire(p.formule) : p.texte || "…"),
      el("div", { class: `conclusion ${v.ton}` }, el("strong", {}, v.titre), expliquer(p, hyp.length)),
    ];
    if (p.contreExemple) {
      blocs.push(el("ul", { class: "valeurs" }, Object.entries(p.contreExemple).map(([nom, val]) =>
        el("li", {}, `${nom} = `, el("span", { class: val ? "v" : "f" }, val ? "vrai" : "faux")))));
    }
    if (!["prouvee", "non_garantie", "impossible", "incoherent"].includes(p.verdict)) return blocs;

    const choix = (id, titre) => el("button", {
      type: "button", role: "tab", id: `onglet-${id}`, "aria-selected": String(onglet === id), "aria-controls": "panneau",
      onclick: () => { onglet = id; actualiser(); $(`onglet-${id}`).focus(); },
    }, titre);
    blocs.push(el("div", { class: "onglets", role: "tablist" }, choix("arbre", "Arbre de preuve"), choix("table", "Table de vérité")));
    blocs.push(el("div", { id: "panneau", role: "tabpanel", "aria-labelledby": `onglet-${onglet}` },
      onglet === "arbre" ? dessinerArbre(p, hyp) : dessinerTable(p, hyp)));
    return blocs;
  }

  function dessinerArbre(p, hyp) {
    const depart = hyp.map((h) => ({ formule: h.formule, origine: h.repere }));
    const nomP = `P${choisie + 1}`;
    let texte;
    if (p.verdict === "impossible") {
      depart.push({ formule: p.formule, origine: nomP });
      texte = `On suppose ${nomP} vraie. Chaque branche aboutit à une contradiction : ${nomP} ne peut donc jamais être vraie.`;
    } else if (p.verdict === "incoherent") {
      texte = "On part des hypothèses seules. Chaque branche aboutit à une contradiction : elles ne peuvent pas être vraies ensemble.";
    } else {
      depart.push({ formule: L.non(p.formule), origine: `¬${nomP}` });
      texte = p.verdict === "prouvee"
        ? `On suppose ${nomP} fausse. Chaque branche aboutit à une contradiction : ${nomP} est donc toujours vraie.`
        : `On suppose ${nomP} fausse. Au moins une branche reste sans contradiction : elle décrit un contre-exemple.`;
    }
    const arbre = L.arbreDePreuve(depart);
    if (!arbre) return [el("p", { class: "explication" }, "L'arbre est trop grand pour être affiché. Le verdict reste valable : il est calculé séparément.")];
    const noeud = (n) => el("div", { class: "noeud" },
      el("ol", { class: "etapes" }, n.lignes.map((l) => el("li", { class: n.conflit && n.conflit.includes(l.n) ? "conflit" : null },
        el("span", { class: "num" }, String(l.n)), el("span", { class: "texte" }, l.texte), el("span", { class: "origine" }, l.origine)))),
      n.enfants.length ? el("div", { class: "enfants" }, n.enfants.map(noeud))
        : el("p", { class: `fin ${n.etat}` }, n.etat === "ouvert" ? "Branche ouverte"
          : n.conflit.length === 2 ? `✕ ${n.conflit[0]} contredit ${n.conflit[1]}` : `✕ ${n.conflit[0]} est toujours faux`));
    return [el("p", { class: "explication" }, texte), el("div", { class: "defile", tabindex: "0", "aria-label": "Arbre de preuve" }, el("div", { class: "arbre" }, noeud(arbre)))];
  }

  function dessinerTable(p, hyp) {
    const table = L.tableDeVerite(hyp.map((h) => h.formule), p.formule);
    if (!table) return [el("p", { class: "explication" }, `La table s'affiche jusqu'à ${L.MAX_VARIABLES_TABLE} variables. Consultez l'arbre de preuve.`)];
    const cellule = (val, classe = "") => el("td", { class: `${val ? "v" : "f"} ${classe}` }, val ? "V" : "F");
    const lignes = [...table.lignes].sort((a, b) => b.admissible - a.admissible);
    const admis = table.lignes.filter((l) => l.admissible).length;
    const texte = hyp.length
      ? `${admis} cas sur ${table.lignes.length} ${admis > 1 ? "respectent" : "respecte"} les hypothèses. Les autres, grisés, sont placés à la fin. Les contre-exemples sont surlignés.`
      : "Sans hypothèse, tous les cas comptent. Les contre-exemples sont surlignés.";
    return [el("p", { class: "explication" }, texte), el("div", { class: "defile", tabindex: "0", "aria-label": "Table de vérité" }, el("table", {},
      el("thead", {}, el("tr", {},
        table.noms.map((n) => el("th", { scope: "col" }, n)),
        hyp.map((h, i) => el("th", { scope: "col", class: i ? null : "debut", title: L.ecrire(h.formule) }, h.repere)),
        el("th", { scope: "col", class: "debut resultat", title: L.ecrire(p.formule) }, `P${choisie + 1}`))),
      el("tbody", {}, lignes.map((l) => el("tr", { class: !l.admissible ? "exclue" : l.resultat ? null : "contre" },
        table.noms.map((n) => cellule(l.valeurs[n])),
        l.hypotheses.map((h, i) => cellule(h, i ? "" : "debut")),
        cellule(l.resultat, "debut resultat"))))))];
  }

  // ------------------------------------------------------------------ Tests

  function dessinerTests() {
    const zone = el("div", { class: "resultats" });
    const bilan = el("p", { class: "bilan", role: "status" });
    function lancer() {
      const tous = window.CAS_DE_TEST.executerTout();
      const reussis = tous.filter((r) => !r.echec).length;
      bilan.className = `bilan ${reussis === tous.length ? "bon" : "mauvais"}`;
      bilan.textContent = `${reussis} tests réussis sur ${tous.length}`;
      zone.replaceChildren(...[...new Set(tous.map((r) => r.groupe))].flatMap((groupe) => [
        el("h3", {}, groupe),
        el("ul", {}, tous.filter((r) => r.groupe === groupe).map((r) => el("li", { class: r.echec ? "echec" : null },
          el("span", { class: "etat" }, r.echec ? "Échec" : "Réussi"), el("span", {}, r.nom),
          el("span", { class: "duree" }, `${r.duree.toFixed(1).replace(".", ",")} ms`),
          r.echec ? el("span", { class: "detail" }, r.echec) : null))),
      ]));
    }
    lancer();
    return el("div", { class: "page-tests" }, el("div", {},
      el("header", {}, el("h2", {}, "Tests automatisés"),
        el("button", { type: "button", class: "bouton", onclick: () => { lancer(); annoncer("Tests relancés."); } }, "Relancer les tests")),
      el("p", {}, "Ces tests contrôlent le moteur lui-même. Le dernier compare trois méthodes de vérification sur 500 problèmes tirés au hasard."),
      bilan, zone));
  }

  // ------------------------------------------------- Rapport et échanges

  function rapport() {
    const lignes = ["# Rapport de vérification", "", `Application de Test, par Ines Draoui. Rapport du ${new Date().toLocaleDateString("fr-FR")}.`];
    for (const m of modules) {
      const r = L.verifierModule(m);
      lignes.push("", `## ${m.nom || "Module sans nom"}`, "");
      if (m.description) lignes.push(m.description, "");
      lignes.push("Hypothèses :", "");
      const h = r.hypotheses.map((x, i) => [x, i]).filter(([x]) => !x.vide);
      lignes.push(...(h.length ? h.map(([x, i]) => `- H${i + 1} : \`${x.texte}\`${x.erreur ? ` (à corriger : ${x.erreur})` : ""}`) : ["- aucune"]));
      lignes.push("", "Propositions :", "");
      r.propositions.forEach((p, i) => {
        if (p.vide) return;
        let suite = "";
        if (p.erreur) suite = ` (${p.erreur})`;
        if (p.contreExemple) suite = `. Contre-exemple : ${Object.entries(p.contreExemple).map(([n, v]) => `${n} = ${v ? "vrai" : "faux"}`).join(", ")}`;
        lignes.push(`- P${i + 1} : \`${p.texte}\` : **${VERDICTS[p.verdict].court}**${suite}`);
      });
    }
    return lignes.join("\n") + "\n";
  }

  async function importer(fichier) {
    let nouveaux = null;
    try { nouveaux = lireModules(JSON.parse(await fichier.text())); } catch { /* signalé ci-dessous */ }
    if (!nouveaux || !nouveaux.length) return annoncer("Ce fichier ne contient pas de modules. Choisissez un fichier créé avec « Exporter les modules ».");
    const debut = modules.length;
    modules.push(...nouveaux);
    enregistrer(); ouvrir(debut);
    annoncer(nouveaux.length > 1 ? `${nouveaux.length} modules importés.` : "1 module importé.");
  }

  function nouveauModule() {
    modules.push({ nom: "Nouveau module", description: "", hypotheses: [""], propositions: [""] });
    enregistrer(); ouvrir(modules.length - 1);
    document.querySelector(".nom-module").select();
  }

  // -------------------------------------------------------------- Démarrage

  function dessiner() {
    $("contenu").replaceChildren(page === "tests" ? dessinerTests() : dessinerModule());
    actualiser();
  }

  window.addEventListener("resize", ajusterArbre);
  $("nouveau-module").addEventListener("click", nouveauModule);
  $("ouvrir-tests").addEventListener("click", () => { page = "tests"; dessiner(); });
  $("telecharger-rapport").addEventListener("click", () => { telecharger("rapport-verification.md", rapport(), "text/markdown"); annoncer("Rapport téléchargé."); });
  $("exporter").addEventListener("click", () => { telecharger("modules.json", JSON.stringify(modules, null, 2), "application/json"); annoncer("Modules exportés."); });
  $("importer").addEventListener("click", () => $("fichier").click());
  $("fichier").addEventListener("change", (e) => { if (e.target.files[0]) importer(e.target.files[0]); e.target.value = ""; });

  dessiner();
})();
