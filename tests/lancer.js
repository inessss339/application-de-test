/* Lance les tests en ligne de commande : npm test */
const { executerTout } = require("./cas.js");

let groupe = "";
const resultats = executerTout();
for (const r of resultats) {
  if (r.groupe !== groupe) console.log(`\n${(groupe = r.groupe)}`);
  console.log(`  ${r.echec ? "ÉCHEC " : "OK    "} ${r.nom}${r.echec ? `\n         ${r.echec}` : ""}`);
}
const echecs = resultats.filter((r) => r.echec).length;
console.log(`\n${resultats.length - echecs} tests réussis sur ${resultats.length}`);
process.exitCode = echecs ? 1 : 0;
