/* AfroMap — espace fondateurs : « Mes statistiques » (lot E, écran C-3 du plan V0.2, 14-12-2026).
   Trois indicateurs seulement (consultations, clics contact, clics itinéraire) ; jamais « visites », « ventes » ni « réservations ».
   Les chiffres viennent de public.commercant_statistiques (app_05) : compteurs anonymes de la fiche et des événements de l'utilisateur. */
(function () {
  "use strict";
  var E = window.AfroMapEspace, $ = E.$, el = E.el;
  var VUES = ["vue-chargement", "vue-connexion", "vue-sans-acces", "vue-stats"];
  var INDICATEURS = [["consultation", "Consultations"], ["clic_contact", "Clics vers vos contacts"], ["clic_itineraire", "Clics vers l'itinéraire"]];

  function vue(id) { VUES.forEach(function (v) { $(v).hidden = v !== id; }); document.querySelector(".entete-actions").hidden = id === "vue-connexion"; }
  function jourParis(decalage) {
    var d = new Date(Date.now() - decalage * 864e5);
    return new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  }
  function dateFr(iso, avecJour) {
    var p = String(iso).slice(0, 10).split("-");
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12));
    return d.toLocaleDateString("fr-FR", avecJour ? { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" } : { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  }
  function nombre(n) { return (+n || 0).toLocaleString("fr-FR"); }
  function tableau(entetes, lignes) {
    var t = el("table", { "class": "tableau" });
    t.appendChild(el("thead", {}, [el("tr", {}, entetes.map(function (h, i) { return el("th", { scope: "col", "class": i ? "nombre" : null, texte: h }); }))]));
    var tb = el("tbody");
    lignes.forEach(function (l) { tb.appendChild(el("tr", {}, l.map(function (c, i) { return el(i ? "td" : "th", i ? { "class": "nombre", texte: c } : { scope: "row", texte: c }); }))); });
    t.appendChild(tb);
    return el("div", { "class": "tableau-defile" }, [t]);
  }

  function afficher(d) {
    var orga = d.categorie === "evenement";
    document.querySelectorAll("[data-orga]").forEach(function (n) { n.hidden = !orga; });
    document.querySelectorAll("[data-commerce]").forEach(function (n) { n.hidden = orga; });
    document.querySelector("[data-lien-evenements]").hidden = !orga;
    $("stats-mention").textContent = d.mention;
    $("stats-dates").textContent = "Du " + dateFr(d.debut) + " au " + dateFr(d.fin) + " inclus (heure de Paris).";

    var z = $("stats-totaux"); z.textContent = "";
    INDICATEURS.forEach(function (k) {
      z.appendChild(el("div", { "class": "indicateur" }, [el("p", { "class": "indicateur-valeur", texte: nombre((d.totaux || {})[k[0]]) }), el("p", { "class": "indicateur-libelle", texte: k[1] })]));
    });

    var be = $("bloc-par-evenement"), ze = $("stats-evenements"); ze.textContent = "";
    be.hidden = !orga;
    if (orga) {
      var f = d.fiche || {};
      var lignes = [["Votre fiche d'organisateur", nombre(f.consultation), nombre(f.clic_contact), nombre(f.clic_itineraire)]];
      (d.par_evenement || []).forEach(function (e) { lignes.push([e.titre + " (" + new Date(e.debut).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }) + ")", nombre(e.consultation), nombre(e.clic_contact), nombre(e.clic_itineraire)]); });
      ze.appendChild(tableau(["", "Consultations", "Clics contacts", "Clics itinéraire"], lignes));
      if (!(d.par_evenement || []).length) ze.appendChild(el("p", { "class": "aide", texte: "Aucun de vos événements n'est encore présenté aux testeurs." }));
    }

    var zj = $("stats-jours"); zj.textContent = "";
    var parJour = {};
    (d.par_jour || []).forEach(function (l) { (parJour[l.jour] = parJour[l.jour] || {})[l.type] = l.nombre; });
    var jours = Object.keys(parJour).sort().reverse();
    if (!jours.length) { zj.appendChild(el("p", { "class": "info", texte: "Aucune consultation ni aucun clic sur cette période." })); return; }
    zj.appendChild(tableau(["Jour", "Consultations", "Clics contacts", "Clics itinéraire"], jours.map(function (j) {
      var x = parJour[j]; return [dateFr(j, true), nombre(x.consultation), nombre(x.clic_contact), nombre(x.clic_itineraire)];
    })));
  }

  function charger() {
    var n = +$("stats-periode").value;
    $("stats-message").textContent = "";
    return E.rpc("commercant_statistiques", { p_debut: jourParis(n - 1), p_fin: jourParis(0) }).then(function (d) { vue("vue-stats"); afficher(d); });
  }

  function demarrer() {
    document.querySelectorAll("[data-deconnexion]").forEach(function (b) { b.addEventListener("click", E.deconnecter); });
    $("stats-periode").addEventListener("change", function () {
      charger().catch(function () { $("stats-message").textContent = "Les statistiques n'ont pas pu être chargées. Réessayez dans un instant."; });
    });
    E.sessionValide().then(function (s) {
      if (!s) { vue("vue-connexion"); return; }
      charger().catch(function (e) {
        if (e && e.code === "session") { E.effacerSession(); vue("vue-connexion"); return; }
        vue("vue-sans-acces");
      });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer); else demarrer();
})();
