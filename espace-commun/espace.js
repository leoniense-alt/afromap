/* AfroMap — module commun aux espaces privés (fondateurs, testeurs, administration).
   Projet Supabase de TEST uniquement. La clé ci-dessous est la clé PUBLIQUE du projet de test (conçue pour être
   publique) : la sécurité repose sur les fonctions du serveur, qui contrôlent le rôle à chaque appel.
   Ne jamais mettre ici une clé secrète, ni l'adresse du projet de production.
   Aucune donnée personnelle dans l'adresse des pages ; aucun texte saisi n'est inséré comme du code. */
(function () {
  "use strict";
  var C = {
    supabaseUrl: "https://mmtujikjqhabucyxvajl.supabase.co",
    cleePublique: "sb_publishable_1XbDgyVGijudIU2RR4VP4A_WoJfAW5Y",
    bucket: "fiches-photos",
    questionnaire: "https://tally.so/r/gbADXP" /* mini-questionnaire des testeurs (Tally gbADXP, publié le 15-12-2026) */
  };
  var CLE_SESSION = "afromap-espace-session";

  var CATEGORIES = {
    restaurant: "Restaurant", evenement: "Événement", epicerie: "Épicerie",
    coiffure: "Coiffure", beaute: "Beauté", cosmetiques: "Cosmétiques"
  };
  // Types d'événements : référentiel V1.11 (neuf types, FORM-009).
  // Fiche selon la catégorie (validé par Léonie le 14-12-2026).
  var SERVICES = { sur_place: "Sur place", a_emporter: "À emporter", livraison: "Livraison", retrait_magasin: "Retrait en magasin",
    vente_en_ligne: "Vente en ligne", en_salon: "En salon", en_institut: "En institut", a_domicile: "À domicile", boutique_physique: "Boutique physique" };
  var RDV = ["telephone", "site", "plateforme", "sans_rdv"], RESA = ["telephone", "site", "plateforme"];
  var PROFILS = {
    restaurant: { votre: "votre restaurant", du: "du restaurant", site: "monrestaurant.fr", insta: "@monrestaurant",
      exemple: "« Cuisine ivoirienne familiale, plats mijotés ».", specialites: "Spécialités", specAide: "Exemple : attiéké poisson, alloco.",
      services: ["sur_place", "a_emporter", "livraison"], resa: "Comment réserver ?", resaTypes: RESA, resaLien: "Lien de réservation",
      contact: "Contact et réservation", carte: "Carte ou menu", carteAide: "Lien vers votre carte (page ou PDF en ligne).", carteBouton: "Voir la carte" },
    epicerie: { votre: "votre épicerie", du: "de l'épicerie", site: "monepicerie.fr", insta: "@monepicerie",
      exemple: "« Épicerie antillaise : épices, produits frais et spécialités des îles ».", specialites: "Produits phares", specAide: "Exemple : épices, farines, produits frais.",
      services: ["retrait_magasin", "livraison", "vente_en_ligne"], resa: null, contact: "Contact",
      carte: "Catalogue ou boutique en ligne", carteAide: "Lien vers votre catalogue ou votre boutique en ligne.", carteBouton: "Voir le catalogue" },
    coiffure: { votre: "votre salon", du: "du salon", site: "monsalon.fr", insta: "@monsalon",
      exemple: "« Salon spécialisé dans les tresses et les cheveux texturés ».", specialites: "Prestations phares", specAide: "Exemple : tresses, locks, soins.",
      services: ["en_salon", "a_domicile"], resa: "Comment prendre rendez-vous ?", resaTypes: RDV, resaLien: "Lien de prise de rendez-vous",
      contact: "Contact et rendez-vous", carte: "Grille de tarifs", carteAide: "Lien vers vos tarifs (page ou PDF en ligne).", carteBouton: "Voir les tarifs" },
    beaute: { votre: "votre institut", du: "de l'institut", site: "moninstitut.fr", insta: "@moninstitut",
      exemple: "« Institut de soins du visage et d'onglerie pour peaux noires et métissées ».", specialites: "Prestations phares", specAide: "Exemple : onglerie, maquillage, soins du visage.",
      services: ["en_institut", "a_domicile"], resa: "Comment prendre rendez-vous ?", resaTypes: RDV, resaLien: "Lien de prise de rendez-vous",
      contact: "Contact et rendez-vous", carte: "Grille de tarifs", carteAide: "Lien vers vos tarifs (page ou PDF en ligne).", carteBouton: "Voir les tarifs" },
    cosmetiques: { votre: "votre boutique", du: "de la boutique", site: "maboutique.fr", insta: "@maboutique",
      exemple: "« Soins naturels au karité pour cheveux crépus et bouclés ».", specialites: "Produits phares", specAide: "Exemple : beurre de karité, huiles, soins capillaires.",
      services: ["boutique_physique", "vente_en_ligne", "livraison"], resa: null, contact: "Contact",
      carte: "Boutique en ligne ou catalogue", carteAide: "Lien vers votre boutique en ligne ou votre catalogue.", carteBouton: "Voir la boutique" }
  };
  var MODES_RESA = { telephone: "Par téléphone", site: "Sur mon site", plateforme: "Sur une plateforme", sans_rdv: "Sans rendez-vous" };
  function profil(cat) { return PROFILS[cat] || PROFILS.restaurant; }

  var TYPES_EVENEMENT = {
    gastronomie: "Gastronomie", culture_patrimoine: "Culture et patrimoine", musique_spectacles: "Musique et spectacles",
    mode_beaute: "Mode et beauté", marches_salons: "Marchés et salons", entrepreneuriat_rencontres: "Entrepreneuriat et rencontres professionnelles",
    ateliers_formations: "Ateliers et formations", loisirs_festivites: "Loisirs et festivités", autres: "Autres"
  };
  var STATUTS_EVENEMENT = { programme: "Programmé", reporte: "Reporté", annule: "Annulé" };

  /* ---------- Session ---------- */
  function lireSession() { try { return JSON.parse(localStorage.getItem(CLE_SESSION)); } catch (e) { return null; } }
  function ecrireSession(s) { localStorage.setItem(CLE_SESSION, JSON.stringify(s)); }
  function effacerSession() { localStorage.removeItem(CLE_SESSION); }

  // Retour du lien de connexion : jetons dans le fragment (#), jamais envoyés au serveur du site.
  function sessionDepuisAdresse() {
    if (location.hash.indexOf("access_token=") === -1 && location.hash.indexOf("error") === -1) return null;
    var p = new URLSearchParams(location.hash.slice(1));
    history.replaceState(null, "", location.pathname + location.search);
    if (p.get("error")) return { erreur: true };
    var s = { access_token: p.get("access_token"), refresh_token: p.get("refresh_token"),
              expire_le: Date.now() + parseInt(p.get("expires_in") || "3600", 10) * 1000 };
    ecrireSession(s);
    return s;
  }

  function entetes(jeton, type) {
    var h = { "apikey": C.cleePublique };
    if (type !== false) h["Content-Type"] = type || "application/json";
    if (jeton) h["Authorization"] = "Bearer " + jeton;
    return h;
  }

  function rafraichir(s) {
    return fetch(C.supabaseUrl + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST", headers: entetes(), body: JSON.stringify({ refresh_token: s.refresh_token })
    }).then(function (r) { if (!r.ok) throw new Error("session"); return r.json(); })
      .then(function (j) {
        var n = { access_token: j.access_token, refresh_token: j.refresh_token, expire_le: Date.now() + j.expires_in * 1000 };
        ecrireSession(n); return n;
      });
  }

  function sessionValide() {
    var s = lireSession();
    if (!s || !s.access_token) return Promise.resolve(null);
    if (s.expire_le - Date.now() > 60000) return Promise.resolve(s);
    return rafraichir(s).catch(function () { effacerSession(); return null; });
  }

  // Ouverture du compte (si l'adresse est sélectionnée) et envoi du lien de connexion.
  function ouvrirCompte(email, espace) {
    return fetch(C.supabaseUrl + "/functions/v1/ouvrir-compte", {
      method: "POST", headers: entetes(), body: JSON.stringify({ email: email, espace: espace })
    }).then(function (r) { return r.ok; }).catch(function () { return false; });
  }

  // Connexion par mot de passe : seuls les comptes déjà ouverts (personnes sélectionnées) existent.
  function connexionMotDePasse(email, motDePasse) {
    return fetch(C.supabaseUrl + "/auth/v1/token?grant_type=password", {
      method: "POST", headers: entetes(), body: JSON.stringify({ email: email, password: motDePasse })
    }).then(function (r) {
      if (!r.ok) throw { code: r.status === 429 ? "trop" : "identifiants" };
      return r.json();
    }).then(function (j) {
      var s = { access_token: j.access_token, refresh_token: j.refresh_token, expire_le: Date.now() + j.expires_in * 1000 };
      ecrireSession(s); return s;
    });
  }

  function definirMotDePasse(motDePasse) {
    return sessionValide().then(function (s) {
      if (!s) throw { code: "session" };
      return fetch(C.supabaseUrl + "/auth/v1/user", { method: "PUT", headers: entetes(s.access_token), body: JSON.stringify({ password: motDePasse }) });
    }).then(function (r) {
      if (r.ok) return true;
      return r.json().catch(function () { return {}; }).then(function (j) {
        throw { code: (j && (j.error_code || j.code)) === "weak_password" ? "faible" : (j && j.error_code === "same_password" ? "identique" : "erreur") };
      });
    });
  }

  // Statistiques : un compteur anonyme ; l'envoi survit au changement de page (keepalive). Jamais bloquant.
  function compter(cibleType, slug, type) {
    var s = lireSession();
    if (!s || !s.access_token) return;
    try {
      fetch(C.supabaseUrl + "/rest/v1/rpc/statistique_enregistrer", {
        method: "POST", headers: entetes(s.access_token), keepalive: true,
        body: JSON.stringify({ p_cible_type: cibleType, p_slug: slug, p_type: type })
      }).catch(function () {});
    } catch (e) {}
  }

  function deconnecter() {
    var s = lireSession();
    effacerSession();
    if (s && s.access_token) fetch(C.supabaseUrl + "/auth/v1/logout", { method: "POST", headers: entetes(s.access_token) }).catch(function () {});
    location.reload();
  }

  /* ---------- Appels au serveur ---------- */
  function rpc(nom, params) {
    return sessionValide().then(function (s) {
      if (!s) throw { code: "session" };
      return fetch(C.supabaseUrl + "/rest/v1/rpc/" + nom, {
        method: "POST", headers: entetes(s.access_token), body: JSON.stringify(params || {})
      });
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) {
          var m = (j && j.message) || "";
          throw { code: m === "acces_refuse" ? "acces" : (r.status === 401 ? "session" : "erreur"), message: m };
        }
        return j;
      });
    });
  }

  function cheminPhoto(chemin) { return chemin.split("/").map(encodeURIComponent).join("/"); }

  function urlPhoto(chemin) {
    if (!chemin) return Promise.resolve(null);
    return sessionValide().then(function (s) {
      if (!s) return null;
      return fetch(C.supabaseUrl + "/storage/v1/object/sign/" + C.bucket + "/" + cheminPhoto(chemin), {
        method: "POST", headers: entetes(s.access_token), body: JSON.stringify({ expiresIn: 3600 })
      }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { return j && j.signedURL ? C.supabaseUrl + "/storage/v1" + j.signedURL : null; });
    }).catch(function () { return null; });
  }

  var TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  function envoyerPhoto(ficheId, fichier) {
    if (!TYPES[fichier.type]) return Promise.reject({ code: "type" });
    if (fichier.size > 2 * 1024 * 1024) return Promise.reject({ code: "taille" });
    var alea = new Uint8Array(9); crypto.getRandomValues(alea);
    var nom = Array.prototype.map.call(alea, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
    var chemin = ficheId + "/" + nom + "." + TYPES[fichier.type];
    return sessionValide().then(function (s) {
      if (!s) throw { code: "session" };
      var h = entetes(s.access_token, fichier.type); h["x-upsert"] = "false"; h["cache-control"] = "3600";
      return fetch(C.supabaseUrl + "/storage/v1/object/" + C.bucket + "/" + cheminPhoto(chemin), { method: "POST", headers: h, body: fichier });
    }).then(function (r) { if (!r.ok) throw { code: "envoi" }; return chemin; });
  }

  /* ---------- Affichage ---------- */
  function el(tag, attrs, enfants) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "texte") n.textContent = attrs[k];
      else if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) n.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
    });
    (enfants || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function $(id) { return document.getElementById(id); }
  function montrer(id, vues) {
    vues.forEach(function (v) { if ($(v)) $(v).hidden = (v !== id); });
  }
  function dateLisible(iso, avecHeure) {
    if (!iso) return "";
    var o = { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" };
    if (avecHeure) { o.hour = "2-digit"; o.minute = "2-digit"; }
    return new Date(iso).toLocaleString("fr-FR", o);
  }
  function lienSur(url) { return /^https:\/\//.test(url || "") ? url : null; }

  // Formulaire de connexion commun (même message dans tous les cas).
  function brancherConnexion(espace, messageEnvoye) {
    var f = $("form-connexion"); if (!f) return;
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var email = $("email").value.trim(), msg = $("connexion-message"), b = f.querySelector("button");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = "Vérifiez votre adresse e-mail."; return; }
      b.disabled = true; msg.textContent = "Envoi en cours…";
      ouvrirCompte(email, espace).then(function () {
        msg.textContent = messageEnvoye;
        b.disabled = false;
      });
    });
  }

  window.AfroMapEspace = {
    C: C, CATEGORIES: CATEGORIES, sessionDepuisAdresse: sessionDepuisAdresse, sessionValide: sessionValide,
    effacerSession: effacerSession, deconnecter: deconnecter, rpc: rpc,
    connexionMotDePasse: connexionMotDePasse, definirMotDePasse: definirMotDePasse, compter: compter, urlPhoto: urlPhoto, envoyerPhoto: envoyerPhoto,
    TYPES_EVENEMENT: TYPES_EVENEMENT, STATUTS_EVENEMENT: STATUTS_EVENEMENT,
    SERVICES: SERVICES, PROFILS: PROFILS, MODES_RESA: MODES_RESA, profil: profil,
    el: el, $: $, montrer: montrer, dateLisible: dateLisible, lienSur: lienSur, brancherConnexion: brancherConnexion
  };
})();
