# Application de Test

**Vérification formelle des propositions de modules avec validation automatisée.**

Réalisé par **Ines Draoui**

## Présentation

Avant de programmer un module, on peut décrire ses règles sous forme de formules logiques. Cette application vérifie ensuite, par une preuve, ce que ces règles garantissent vraiment.

Un module contient :

- des **hypothèses** : les règles que le module respecte toujours ;
- des **propositions** : ce que ces règles doivent garantir.

Exemple avec un module d'authentification :

```
H1 : connecté → identifiant ∧ motDePasse
H2 : troisÉchecs → bloqué
H3 : bloqué → ¬connecté

P1 : troisÉchecs → ¬connecté                 Prouvée
P3 : identifiant ∧ motDePasse → connecté     Non garantie
```

P3 n'est pas garantie : si le compte est bloqué, de bons identifiants ne suffisent pas. L'application donne ce contre-exemple.

## Lancer l'application

Décompressez le dossier, puis ouvrez `index.html` dans un navigateur récent (Chrome, Edge ou Firefox). Aucune installation ni connexion Internet n'est nécessaire.

## Fonctionnalités

- Verdict mis à jour pendant la saisie
- Contre-exemple pour chaque proposition non garantie
- Arbre de preuve et table de vérité
- Détection des hypothèses contradictoires
- Erreurs de syntaxe expliquées et localisées
- Rapport de vérification au format Markdown
- Export et import des modules en JSON
- Sauvegarde automatique dans le navigateur
- Tests automatisés consultables dans l'application

## Écrire une formule

| Connecteur | Symbole | Au clavier |
|---|---|---|
| Négation | `¬` | `!`, `~`, `non` |
| Et | `∧` | `&`, `et` |
| Ou exclusif | `⊕` | `^`, `xor` |
| Ou | `∨` | `\|`, `ou` |
| Implication | `→` | `->`, `=>`, `implique` |
| Équivalence | `↔` | `<->`, `<=>`, `ssi` |
| Constantes | `⊤`, `⊥` | `vrai`, `faux` |

Les connecteurs sont classés du plus prioritaire au moins prioritaire. L'implication est associative à droite : `a → b → c` se lit `a → (b → c)`.

Un nom de variable commence par une lettre et peut contenir des lettres, des accents, des chiffres et `_`.

## Verdicts

| Verdict | Signification |
|---|---|
| Prouvée | Vraie dans tous les cas permis par les hypothèses |
| Non garantie | Fausse dans au moins un cas permis, et vraie dans un autre |
| Impossible | Fausse dans tous les cas permis |
| Hypothèses incohérentes | Aucun cas ne respecte toutes les hypothèses |

## Méthode de vérification

Pour prouver que des hypothèses `H` entraînent une proposition `P`, l'application cherche un cas où `H` est vraie et `P` est fausse. Si ce cas n'existe pas, `P` est prouvée. S'il existe, c'est un contre-exemple.

Trois méthodes sont programmées :

1. la **recherche de modèle** par essais successifs, qui calcule le verdict ;
2. la **méthode des tableaux**, qui construit l'arbre de preuve ;
3. la **table de vérité**, qui énumère tous les cas.

Les tests vérifient que ces trois méthodes donnent la même réponse sur 500 problèmes tirés au hasard.

## Tests

Dans l'application, ouvrez « Tests automatisés ». En ligne de commande, avec [Node.js](https://nodejs.org) :

```
npm test
```

## Organisation du projet

```
application-de-test/
├── index.html          page principale
├── css/style.css       apparence
├── js/logique.js       moteur de logique
├── js/exemples.js      modules d'exemple
├── js/interface.js     interface
├── tests/cas.js        tests du moteur
├── tests/lancer.js     lancement en ligne de commande
└── package.json
```

Technologies : HTML, CSS et JavaScript, sans bibliothèque externe.

## Limites

- L'application traite la logique propositionnelle, sans quantificateurs (∀, ∃).
- Elle vérifie les règles décrites, pas le code source du module.
- La table de vérité s'affiche jusqu'à 8 variables.
- Un problème trop complexe reçoit le verdict « Trop complexe » plutôt qu'une réponse incertaine.

---

Ines Draoui
