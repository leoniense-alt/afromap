/* AfroMap — espace fondateurs : événements des organisateurs (lot D, 14-12-2026).
   Limites, états et accords sont contrôlés par le serveur (app_04) ; cette page ne fait qu'afficher et transmettre. */
(function () {
  "use strict";
  var E = window.AfroMapEspace, $ = E.$, el = E.el;
  var VUES = ["vue-chargement", "vue-connexion", "vue-sans-acces", "vue-evenements"];
  var TEXTES = ["titre", "type_principal", "type_precision", "lieu", "adresse", "code_postal", "ville", "description",
                "prix_entree", "billetterie", "contact_email", "contact_telephone"];
  var ETATS = { brouillon: "Brouillon", en_relecture: "En relecture", a_corriger: "À corriger", validee: "Validé", retiree: "Retiré" };
  var LIBELLES = {
    titre: "le nom de l'événement", type_principal: "le type", type_precision: "la précision du type (obligatoire pour « Autres »)",
    debut: "la date et l'heure de début", fin: "la fin (elle ne peut pas précéder le début)", lieu: "le lieu",
    adresse: "l'adresse", code_postal: "le code postal (5 chiffres)", ville: "la ville", description: "la description",
    prix_entree: "le prix d'entrée (80 caractères au plus)", billetterie: "le lien de billetterie (adresse commençant par https://)",
    contact_email: "l'e-mail de contact", contact_telephone: "le téléphone de contact (chiffres, espaces, points ou tirets)",
    autorisation_photos: "l'autorisation d'afficher le visuel", photos_limite: "le nombre d'images", coordonnees: "l'adresse"
  };
  var donnees = null, courant = null, visuel = null, position = { cle: null, lat: null, lon: null };

  function vue(id) {
    E.montrer(id, VUES);
    document.querySelector(".entete-actions").hidden = (id === "vue-connexion" || id === "vue-chargement");
  }
  function deuxChiffres(n) { return (n < 10 ? "0" : "") + n; }
  function versChamp(iso) { // ISO → valeur d'un champ date et heure (heure du navigateur)
    if (!iso) return "";
    var d = new Date(iso);
    return d.getFullYear() + "-" + deuxChiffres(d.getMonth() + 1) + "-" + deuxChiffres(d.getDate()) + "T" + deuxChiffres(d.getHours()) + ":" + deuxChiffres(d.getMinutes());
  }
  function depuisChamp(v) { return v ? new Date(v).toISOString() : null; }

  function texteErreur(e) {
    var m = (e && e.message) || "";
    if (e && e.code === "session") { E.effacerSession(); vue("vue-connexion"); return "Votre session a pris fin."; }
    if (m.indexOf("champs_manquants:") === 0) return "Pour envoyer cet événement, complétez : " + m.slice(17).split(",").map(function (c) { return LIBELLES[c] || c; }).join(", ") + ".";
    if (m.indexOf("champ_invalide:") === 0) return "Vérifiez " + (LIBELLES[m.slice(15)] || "les informations saisies") + ".";
    if (m.indexOf("limite_evenements:") === 0) {
      var n = m.slice(18);
      return "Votre offre permet " + n + " événement" + (n === "1" ? "" : "s") + " à venir présenté" + (n === "1" ? "" : "s") + " à la fois. Cet événement reste enregistré en brouillon : vous pourrez l'envoyer quand un événement en cours sera terminé ou annulé.";
    }
    if (m === "limite_detaille") return "Un seul événement à venir peut avoir une page détaillée à la fois. Décochez « page détaillée » ou attendez la fin de l'autre événement.";
    if (m === "detail_non_inclus") return "Votre offre ne comprend pas de page détaillée : l'événement apparaît dans la liste de votre fiche.";
    if (m === "evenement_passe") return "Cet événement est déjà passé : il ne peut pas être envoyé.";
    if (m === "deja_valide") return "Un événement déjà validé ne peut pas être supprimé : signalez plutôt son annulation.";
    if (m === "etat_incompatible") return "Cet événement est déjà en relecture.";
    if (m === "photo_invalide") return "Le visuel n'a pas pu être pris en compte. Envoyez-le de nouveau.";
    if (m === "evenement_retire") return "Cet événement a été retiré par AfroMap : il ne peut plus être modifié.";
    return "L'opération n'a pas abouti. Réessayez dans un instant.";
  }
  function info(id, texte, alerte) { var n = $(id); n.className = alerte ? "alerte" : "info"; n.textContent = texte || ""; }

  /* ---------- Offre ---------- */
  function afficherOffre(d) {
    var pro = d.offre === "evenement_pro", ul = $("offre-detail");
    $("offre-nom").textContent = pro ? "Événement Pro (essai attribué par AfroMap pour les tests)" : "Offre gratuite";
    ul.textContent = "";
    (pro ? ["4 événements à venir présentés à la fois, dans la liste de votre fiche.",
            "Parmi eux, 1 événement avec une page détaillée : description, prix, billetterie, contacts, visuel.",
            "Votre fiche d'organisateur est présentée en entier."]
         : ["1 événement à venir présenté à la fois, dans la liste de votre fiche (nom, date, ville, type, statut).",
            "Pas de page détaillée.",
            "Votre fiche d'organisateur se limite à la présentation et à trois photos au plus."])
      .forEach(function (t) { ul.appendChild(el("li", { texte: t })); });
  }

  /* ---------- Liste ---------- */
  function bouton(texte, classe, action) {
    var b = el("button", { type: "button", "class": "btn btn-petit " + (classe || ""), texte: texte });
    b.addEventListener("click", function () { b.disabled = true; Promise.resolve(action()).finally(function () { b.disabled = false; }); });
    return b;
  }
  function signalerStatut(ev, statut, ok) {
    return E.rpc("organisateur_statut_evenement", { p_id: ev.id, p_statut: statut })
      .then(function (d) { afficher(d); info("liste-message", ok); })
      .catch(function (e) { info("liste-message", texteErreur(e), true); });
  }
  function carte(ev) {
    var c = el("article", { "class": "carte-bloc" });
    c.appendChild(el("h3", { texte: ev.titre || "Sans nom", style: "margin-top:0" }));
    var ligne = [ev.debut ? E.dateLisible(ev.debut, true) : "Date à préciser", ev.ville, E.TYPES_EVENEMENT[ev.type_principal]].filter(Boolean).join(" · ");
    c.appendChild(el("p", { "class": "info", texte: ligne }));
    var p = el("p", { "class": "pastilles" }, [el("span", { "class": "etat etat-" + ev.etat, texte: ETATS[ev.etat] || ev.etat })]);
    if (ev.statut_public !== "programme") p.appendChild(el("span", { "class": "pastille pastille-statut", texte: E.STATUTS_EVENEMENT[ev.statut_public] }));
    if (ev.detaille) p.appendChild(el("span", { "class": "pastille", texte: "Page détaillée" }));
    if (ev.passe) p.appendChild(el("span", { "class": "pastille pastille-ref", texte: "Passé" }));
    if (ev.version_en_ligne && ev.etat !== "validee") p.appendChild(el("span", { "class": "pastille pastille-ref", texte: "Version validée toujours présentée" }));
    c.appendChild(p);
    if (ev.etat === "a_corriger" && ev.commentaire_relecture) c.appendChild(el("p", { "class": "alerte", texte: "Correction demandée par AfroMap : " + ev.commentaire_relecture }));
    var a = el("div", { "class": "actions" });
    if (ev.etat !== "retiree") a.appendChild(bouton(ev.etat === "en_relecture" ? "Voir" : "Modifier", "btn-ghost", function () { ouvrir(ev); }));
    if (ev.version_en_ligne && !ev.passe) {
      if (ev.statut_public !== "reporte") a.appendChild(bouton("Signaler un report", "btn-ghost", function () { return signalerStatut(ev, "reporte", "Report signalé : il est affiché tout de suite, sans nouvelle relecture."); }));
      if (ev.statut_public !== "annule") a.appendChild(bouton("Signaler une annulation", "btn-alerte", function () {
        if (!confirm("Signaler l'annulation de cet événement ? Elle est affichée tout de suite.")) return;
        return signalerStatut(ev, "annule", "Annulation signalée : elle est affichée tout de suite.");
      }));
      if (ev.statut_public !== "programme") a.appendChild(bouton("Remettre au programme", "btn-ghost", function () { return signalerStatut(ev, "programme", "L'événement est de nouveau indiqué comme programmé."); }));
    }
    if (!ev.version_en_ligne && !ev.valide_le) a.appendChild(bouton("Supprimer", "btn-alerte", function () {
      if (!confirm("Supprimer ce brouillon ? Cette action est définitive.")) return;
      return E.rpc("organisateur_supprimer_evenement", { p_id: ev.id }).then(function (d) {
        if (courant && courant.id === ev.id) fermer();
        afficher(d); info("liste-message", "Brouillon supprimé.");
      }).catch(function (e) { info("liste-message", texteErreur(e), true); });
    }));
    c.appendChild(a);
    return c;
  }
  function afficher(d) {
    donnees = d;
    afficherOffre(d);
    var z = $("liste-evenements"); z.textContent = "";
    if (!d.evenements.length) z.appendChild(el("p", { "class": "info", texte: "Aucun événement pour le moment." }));
    d.evenements.forEach(function (ev) { z.appendChild(carte(ev)); });
  }

  /* ---------- Formulaire ---------- */
  function cleAdresse() { return ["adresse", "code_postal", "ville"].map(function (c) { return $("e-" + c).value.trim().toLowerCase(); }).join("|"); }
  function localiser() { // Base Adresse Nationale (T11) : seule l'adresse de l'événement est envoyée.
    var cle = cleAdresse(), adresse = $("e-adresse").value.trim(), cp = $("e-code_postal").value.trim(), ville = $("e-ville").value.trim();
    if (cle === position.cle) return Promise.resolve();
    if (!adresse || !/^[0-9]{5}$/.test(cp)) { position = { cle: cle, lat: null, lon: null }; $("ev-position").textContent = "Position sur la carte : indiquez l'adresse et le code postal."; return Promise.resolve(); }
    var ctrl = window.AbortController ? new AbortController() : null, minuterie = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);
    return fetch("https://data.geopf.fr/geocodage/search?index=address&limit=1&q=" + encodeURIComponent(adresse + " " + ville) + "&postcode=" + encodeURIComponent(cp),
      { credentials: "omit", referrerPolicy: "no-referrer", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error("ban"); return r.json(); })
      .then(function (j) {
        var f = j && j.features && j.features[0], c = f && f.geometry && f.geometry.coordinates;
        if (f && c && f.properties && f.properties.score >= 0.5 && f.properties.postcode === cp) {
          position = { cle: cle, lat: Math.round(c[1] * 1e6) / 1e6, lon: Math.round(c[0] * 1e6) / 1e6 };
          $("ev-position").textContent = "Position sur la carte : trouvée (" + f.properties.label + ").";
        } else { position = { cle: cle, lat: null, lon: null }; $("ev-position").textContent = "Position sur la carte : adresse non reconnue. L'événement peut être enregistré quand même."; }
      }).catch(function () {
        position = { cle: null, lat: null, lon: null };
        $("ev-position").textContent = "Position sur la carte : le service d'adresses n'a pas répondu. Elle sera recherchée au prochain enregistrement.";
      }).then(function () { clearTimeout(minuterie); });
  }
  function majAffichage() {
    $("champ-precision").hidden = $("e-type_principal").value !== "autres";
    var det = $("e-detaille").checked;
    $("bloc-detail").hidden = !det;
    $("case-photos").hidden = !(det && visuel);
    $("case-contacts").hidden = !det;
    var payant = document.querySelector("input[name=e-gratuit]:checked");
    $("champ-prix").hidden = !!(payant && payant.value === "oui");
  }
  function afficherVisuel() {
    var z = $("ev-visuel"); z.textContent = "";
    if (visuel) {
      var v = el("div", { "class": "photo-vignette" });
      E.urlPhoto(visuel).then(function (u) { if (u) v.insertBefore(el("img", { src: u, alt: "" }), v.firstChild); });
      var b = el("button", { type: "button", texte: "Retirer" });
      b.addEventListener("click", function () { visuel = null; afficherVisuel(); majAffichage(); });
      v.appendChild(b); z.appendChild(v);
    }
    $("btn-visuel").textContent = visuel ? "Remplacer le visuel" : "Choisir un visuel";
  }
  function ouvrir(ev) {
    courant = ev || null;
    var f = $("form-evenement"), lim = donnees.limites;
    $("form-titre").textContent = ev ? "Modifier · " + (ev.titre || "événement") : "Nouvel événement";
    TEXTES.forEach(function (c) { $("e-" + c).value = (ev && ev[c]) || ""; });
    $("e-debut").value = versChamp(ev && ev.debut); $("e-fin").value = versChamp(ev && ev.fin);
    document.querySelectorAll("input[name=e-gratuit]").forEach(function (r) { r.checked = !!ev && ev.gratuit !== null && ev.gratuit !== undefined && (r.value === "oui") === ev.gratuit; });
    var detPossible = lim.detailles > 0;
    $("e-detaille").checked = !!(ev && ev.detaille) && detPossible;
    $("e-detaille").disabled = !detPossible;
    $("detail-aide").textContent = detPossible ? "Votre offre permet une page détaillée pour un seul événement à venir à la fois."
      : "Votre offre gratuite ne comprend pas de page détaillée : l'événement apparaît seulement dans la liste de votre fiche (nom, date, ville, type, statut).";
    visuel = (ev && ev.visuel) || null;
    $("e-autorisation-testeurs").checked = !!(ev && ev.autorisation_testeurs);
    $("e-autorisation-photos").checked = !!(ev && ev.autorisation_photos);
    $("e-autorisation-contacts").checked = !!(ev && ev.autorisation_contacts);
    position = ev && ev.latitude !== null && ev.latitude !== undefined ? { cle: null, lat: +ev.latitude, lon: +ev.longitude } : { cle: null, lat: null, lon: null };
    position.cle = position.lat !== null ? cleAdresse() : null;
    $("ev-position").textContent = position.lat !== null ? "Position sur la carte : enregistrée." : "";
    $("ev-etat-ligne").hidden = !ev;
    if (ev) { $("ev-etat").textContent = ETATS[ev.etat] || ev.etat; $("ev-etat").className = "etat etat-" + ev.etat; }
    $("ev-commentaire").hidden = !(ev && ev.etat === "a_corriger" && ev.commentaire_relecture);
    $("ev-commentaire").textContent = ev && ev.commentaire_relecture ? "Correction demandée par AfroMap : " + ev.commentaire_relecture : "";
    var lecture = !!ev && ev.etat === "en_relecture";
    f.querySelectorAll("input, select, textarea, #btn-visuel").forEach(function (n) { if (n.id !== "e-detaille" || detPossible) n.disabled = lecture; });
    $("btn-ev-enregistrer").hidden = lecture; $("btn-ev-soumettre").hidden = lecture;
    info("ev-message", lecture ? "Cet événement est en relecture : il ne peut pas être modifié pour l'instant." : "");
    afficherVisuel(); majAffichage();
    f.hidden = false; $("btn-nouveau").hidden = true;
    f.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  function fermer() { $("form-evenement").hidden = true; $("btn-nouveau").hidden = false; courant = null; }

  function lire() {
    var p = { id: courant ? courant.id : null };
    TEXTES.forEach(function (c) { p[c] = $("e-" + c).value; });
    p.debut = depuisChamp($("e-debut").value); p.fin = depuisChamp($("e-fin").value);
    var g = document.querySelector("input[name=e-gratuit]:checked"); p.gratuit = g ? g.value === "oui" : null;
    p.detaille = $("e-detaille").checked;
    p.visuel = visuel; p.photos = [];
    p.latitude = position.lat; p.longitude = position.lon;
    return p;
  }
  function enregistrer(texteOk) {
    info("ev-message", "Enregistrement…");
    var avant = donnees.evenements.map(function (e) { return e.id; });
    var cases = ["testeurs", "photos", "contacts"].map(function (k) { return $("e-autorisation-" + k).checked; });
    return localiser().then(function () { return E.rpc("organisateur_enregistrer_evenement", { p: lire() }); }).then(function (d) {
      afficher(d);
      var id = courant ? courant.id : null;
      var ev = d.evenements.filter(function (e) { return id ? e.id === id : avant.indexOf(e.id) === -1; })[0];
      if (!ev) throw { code: "erreur", message: "" };
      var message = $("ev-position").textContent;
      ouvrir(ev);
      if (message) $("ev-position").textContent = message;
      ["testeurs", "photos", "contacts"].forEach(function (k, i) { if (cases[i]) $("e-autorisation-" + k).checked = true; });
      info("ev-message", texteOk || "Brouillon enregistré.");
      return ev;
    }).catch(function (e) { info("ev-message", texteErreur(e), true); e.signale = true; throw e; });
  }
  function soumettre() {
    var aut = { p_autorisation_testeurs: $("e-autorisation-testeurs").checked,
                p_autorisation_photos: $("e-autorisation-photos").checked && !!visuel && $("e-detaille").checked,
                p_autorisation_contacts: $("e-autorisation-contacts").checked && $("e-detaille").checked };
    enregistrer("…").then(function (ev) {
      info("ev-message", "Envoi pour relecture…");
      aut.p_id = ev.id;
      return E.rpc("organisateur_soumettre_evenement", aut);
    }).then(function (d) {
      afficher(d); fermer();
      info("liste-message", "Votre événement a été envoyé pour relecture. Merci !");
      $("liste-message").scrollIntoView({ block: "center", behavior: "smooth" });
    }).catch(function (e) { if (e && !e.signale) info("ev-message", texteErreur(e), true); });
  }

  /* ---------- Démarrage ---------- */
  function demarrer() {
    document.querySelectorAll("[data-deconnexion]").forEach(function (b) { b.addEventListener("click", E.deconnecter); });
    var sel = $("e-type_principal");
    Object.keys(E.TYPES_EVENEMENT).forEach(function (k) { sel.appendChild(el("option", { value: k, texte: E.TYPES_EVENEMENT[k] })); });
    ["e-type_principal", "e-detaille"].forEach(function (id) { $(id).addEventListener("change", majAffichage); });
    document.querySelectorAll("input[name=e-gratuit]").forEach(function (r) { r.addEventListener("change", majAffichage); });
    $("btn-nouveau").addEventListener("click", function () { ouvrir(null); });
    $("btn-ev-fermer").addEventListener("click", fermer);
    $("btn-ev-enregistrer").addEventListener("click", function () { enregistrer().catch(function () {}); });
    $("btn-ev-soumettre").addEventListener("click", soumettre);
    $("btn-visuel").addEventListener("click", function () { $("e-visuel-fichier").click(); });
    $("e-visuel-fichier").addEventListener("change", function () {
      var fichier = this.files && this.files[0]; this.value = "";
      if (!fichier) return;
      info("ev-message", "Envoi du visuel…");
      E.envoyerPhoto(donnees.fiche_id, fichier).then(function (chemin) {
        visuel = chemin; afficherVisuel(); majAffichage();
        return enregistrer("Visuel ajouté. Cochez l'autorisation d'affichage avant l'envoi.");
      }).catch(function (e) {
        if (e && e.signale) return;
        info("ev-message", e && e.code === "type" ? "Format non accepté : choisissez une image JPEG, PNG ou WebP."
          : e && e.code === "taille" ? "Cette image dépasse 2 Mo. Réduisez-la, puis réessayez." : "Le visuel n'a pas pu être envoyé. Réessayez dans un instant.", true);
      });
    });

    E.sessionValide().then(function (s) {
      if (!s) { vue("vue-connexion"); return; }
      E.rpc("organisateur_evenements").then(function (d) { vue("vue-evenements"); afficher(d); })
        .catch(function (e) {
          if (e && e.code === "session") { E.effacerSession(); vue("vue-connexion"); return; }
          vue("vue-sans-acces");
        });
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer); else demarrer();
})();
