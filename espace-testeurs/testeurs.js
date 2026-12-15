/* AfroMap — espace testeurs (lot B, 14-12-2026). Projet Supabase de TEST uniquement.
   - Profil (pseudo, zone, genre facultatif) demandé à la première connexion d'un testeur.
   - J'aime : on n'affiche que le total. Favoris : liste privée. Aucun effet sur la Sélection AfroMap.
   - « Autour de moi » : position demandée au clic seulement, utilisée sur l'appareil, jamais envoyée.
   - Statistiques : consultation, clic contact (Réserver, Appeler, WhatsApp, site, réseaux), clic itinéraire.
     Ce ne sont jamais des réservations, des visites ni des ventes.
   - Commerce référencé : nom, adresse, photo principale et statut seulement (grille §10.2).
   Aucune donnée personnelle dans l'adresse ; les textes sont toujours insérés comme du texte.
   Version précédente : Anciennes versions\avant lot B (14-12-2026)\. */
(function () {
  "use strict";
  var E = window.AfroMapEspace, $ = E.$, el = E.el;
  var VUES = ["vue-chargement", "vue-connexion", "vue-sans-acces", "vue-bientot", "vue-profil", "vue-guide", "vue-fiche", "vue-mon-profil", "vue-supprime", "vue-evenement"];
  var MOI = null, FICHES = [], POSITION = null;

  function vue(id) {
    E.montrer(id, VUES);
    document.querySelectorAll(".entete-actions").forEach(function (n) { n.hidden = (id === "vue-connexion" || id === "vue-chargement"); });
  }
  function estTesteur() { return !!(MOI && MOI.roles && MOI.roles.indexOf("testeur") !== -1); }

  /* ---------- Éléments communs ---------- */
  function pastilles(f) {
    var p = el("p", { "class": "pastilles" });
    p.appendChild(el("span", { "class": "pastille", texte: E.CATEGORIES[f.categorie] || f.categorie || "" }));
    p.appendChild(f.niveau === "recommande" ? el("span", { "class": "pastille pastille-reco", texte: "Sélection AfroMap" })
                                            : el("span", { "class": "pastille pastille-ref", texte: f.categorie === "evenement" ? "Organisateur référencé" : "Commerce référencé" }));
    return p;
  }
  function vignette(f, conteneur) {
    var v = el("div", { "class": "vignette", "aria-hidden": "true" });
    v.appendChild(el("span", { texte: (f.nom || "?").charAt(0) }));
    conteneur.appendChild(v);
    E.urlPhoto(f.photo_principale).then(function (u) {
      if (!u) return;
      v.textContent = ""; v.appendChild(el("img", { src: u, alt: "", loading: "lazy" }));
    });
  }
  function texteJaimes(n) { n = +n || 0; return n === 0 ? "Aucun J'aime" : n + " J'aime"; }
  function erreur(cible, e) {
    if (e && e.code === "session") { E.effacerSession(); vue("vue-connexion"); return; }
    if (e && e.code === "acces") { demarrerSession(); return; }
    cible.textContent = "Les informations n'ont pas pu être chargées. Réessayez dans un instant.";
  }

  /* ---------- Distance (calculée sur l'appareil) ---------- */
  function distanceKm(a, b) {
    var R = 6371, rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function coord(f) {
    if (f.latitude === null || f.latitude === undefined || f.longitude === null || f.longitude === undefined) return null;
    var lat = parseFloat(f.latitude), lon = parseFloat(f.longitude);
    return isFinite(lat) && isFinite(lon) ? { lat: lat, lon: lon } : null;
  }
  function texteDistance(km) { return km < 0.975 ? Math.max(50, Math.round(km * 1000 / 50) * 50) + " m" : km.toFixed(km < 10 ? 1 : 0).replace(".", ",") + " km"; }

  /* ---------- Liste ---------- */
  function afficherListe() {
    var liste = $("liste"), info = $("liste-info"), fiches = FICHES.slice();
    liste.textContent = "";
    if (POSITION) {
      fiches.forEach(function (f) { var c = coord(f); f._km = c ? distanceKm(POSITION, c) : null; });
      fiches.sort(function (a, b) { return (a._km === null) - (b._km === null) || (a._km || 0) - (b._km || 0); });
    }
    var sansPosition = POSITION ? fiches.filter(function (f) { return f._km === null; }).length : 0;
    info.textContent = fiches.length === 0 ? "Aucune adresse ne correspond à votre recherche."
      : (fiches.length + (fiches.length > 1 ? " adresses" : " adresse")) + (POSITION ? " · de la plus proche à la plus éloignée" : "")
        + (sansPosition ? " (" + sansPosition + " sans position connue, en fin de liste)" : "");
    fiches.forEach(function (f) {
      var lien = el("a", { href: "fiche/?f=" + encodeURIComponent(f.slug), "class": "carte-lien" });
      vignette(f, lien);
      var lieu = (f.categorie === "evenement" && f.evenement_date ? E.dateLisible(f.evenement_date) + " · " : "") + [f.code_postal, f.ville].filter(Boolean).join(" ");
      var km = POSITION && f._km !== null && f._km !== undefined ? " · à " + texteDistance(f._km) : "";
      lien.appendChild(el("div", { "class": "carte-corps" }, [
        pastilles(f), el("h3", { texte: f.nom }),
        f.sous_titre ? el("p", { "class": "carte-sous-titre", texte: f.sous_titre }) : null,
        el("p", { "class": "carte-lieu", texte: lieu + km }),
        el("p", { "class": "carte-jaimes", texte: (f.aime ? "♥ " : "♡ ") + texteJaimes(f.jaimes) + (f.favori ? " · ★ Favori" : "") })
      ]));
      liste.appendChild(el("li", { "class": "carte" }, [lien]));
    });
  }
  function chargerListe() {
    $("liste-info").textContent = "Chargement…"; $("liste").textContent = "";
    return E.rpc("testeur_fiches", { p_categorie: $("filtre-categorie").value || null, p_lieu: $("filtre-lieu").value.trim() || null })
      .then(function (fiches) { FICHES = fiches || []; afficherListe(); })
      .catch(function (e) { erreur($("liste-info"), e); });
  }
  function autourDeMoi() {
    var b = $("btn-autour"), info = $("liste-info");
    if (!("geolocation" in navigator)) { info.textContent = "Votre appareil ne permet pas la localisation. Cherchez par ville ou code postal."; return; }
    b.disabled = true; info.textContent = "Recherche de votre position…";
    navigator.geolocation.getCurrentPosition(function (p) {
      POSITION = { lat: p.coords.latitude, lon: p.coords.longitude };  // en mémoire de la page seulement
      b.disabled = false; b.textContent = "📍 Trié autour de moi"; b.setAttribute("aria-pressed", "true");
      afficherListe();
    }, function () {
      b.disabled = false;
      info.textContent = "Localisation refusée ou indisponible. Vous pouvez chercher par ville ou par code postal.";
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  }

  /* ---------- Fiche ---------- */
  function telephoneHref(t) { var n = (t || "").replace(/[^\d+]/g, ""); return n.length >= 6 ? "tel:" + n : null; }
  function whatsappHref(t) {
    var n = (t || "").replace(/[^\d+]/g, ""); if (n.length < 6) return null;
    n = n.charAt(0) === "0" ? "33" + n.slice(1) : n.replace(/^\+/, "");
    return "https://wa.me/" + n;
  }
  function itineraireHref(f) {
    var c = coord(f);
    var dest = c ? c.lat + "," + c.lon : [f.adresse, f.code_postal, f.ville].filter(Boolean).join(" ");
    return dest ? "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(dest) : null;
  }

  // Recommandation éditoriale : raisons publiques, base et date de la dernière vérification (CRE-09, HM-08). Jamais de note.
  function blocReco(r, zone, titre) {
    if (!r) return;
    var b = el("section", { "class": "encadre-reco" }, [el("h2", { texte: titre })]);
    if (r.raisons && r.raisons.length) b.appendChild(el("ul", {}, r.raisons.map(function (x) { return el("li", { texte: x }); })));
    var base = r.base === "visite" ? "Recommandé après visite" : r.base === "dossier" ? "Recommandé sur dossier" : "Recommandation éditoriale Sélection AfroMap";
    b.appendChild(el("p", { "class": "note", texte: base + (r.verifiee_le ? " · Dernière vérification : " + E.dateLisible(r.verifiee_le) : "") + " · Aucune recommandation ne s'achète." }));
    zone.appendChild(b);
  }

  function boutonsReaction(f, zone) {
    if (!estTesteur()) return;
    var b = el("div", { "class": "reactions" });
    var coeur = el("button", { type: "button", "class": "btn-reaction" });
    var etoile = el("button", { type: "button", "class": "btn-reaction" });
    var msg = el("p", { "class": "info", role: "status", "aria-live": "polite" });
    function maj() {
      coeur.textContent = (f.aime ? "♥ " : "♡ ") + texteJaimes(f.jaimes);
      coeur.setAttribute("aria-label", (f.aime ? "Retirer mon J'aime" : "J'aime") + " — " + texteJaimes(f.jaimes));
      coeur.setAttribute("aria-pressed", f.aime ? "true" : "false");
      etoile.textContent = f.favori ? "★ Dans mes favoris" : "☆ Ajouter aux favoris";
      etoile.setAttribute("aria-pressed", f.favori ? "true" : "false");
    }
    function echec() { msg.textContent = "L'action n'a pas abouti. Réessayez."; }
    coeur.addEventListener("click", function () {
      coeur.disabled = true; msg.textContent = "";
      E.rpc("testeur_jaime", { p_slug: f.slug, p_aime: !f.aime }).then(function (r) { f.aime = r.aime; f.jaimes = r.total; maj(); })
        .catch(echec).then(function () { coeur.disabled = false; });
    });
    etoile.addEventListener("click", function () {
      etoile.disabled = true; msg.textContent = "";
      E.rpc("testeur_favori", { p_slug: f.slug, p_favori: !f.favori }).then(function (r) { f.favori = r.favori; maj(); })
        .catch(echec).then(function () { etoile.disabled = false; });
    });
    maj();
    b.appendChild(coeur); b.appendChild(etoile); b.appendChild(msg);
    b.appendChild(el("p", { "class": "aide", texte: "Les J'aime n'ont aucun effet sur la recommandation éditoriale Sélection AfroMap." }));
    zone.appendChild(b);
  }

  function chargerFiche() {
    var slug = new URLSearchParams(location.search).get("f") || "", zone = $("fiche");
    if (!/^[a-z0-9-]{1,80}$/.test(slug)) { zone.textContent = "Cette fiche n'existe pas."; return; }
    E.rpc("testeur_fiche", { p_slug: slug }).then(function (f) {
      document.title = f.nom + " — Version de test AfroMap";
      zone.textContent = "";
      // Une consultation par fiche et par onglet ; rien n'identifie la personne.
      try { if (!sessionStorage.getItem("vu:" + slug)) { sessionStorage.setItem("vu:" + slug, "1"); E.compter("fiche", slug, "consultation"); } } catch (e) {}

      var tete = el("div", { "class": "fiche-tete" });
      vignette(f, tete);
      tete.appendChild(el("div", {}, [pastilles(f), el("h1", { texte: f.nom }),
        f.niveau === "recommande" && f.sous_titre ? el("p", { "class": "fiche-sous-titre", texte: f.sous_titre }) : null]));
      zone.appendChild(tete);
      boutonsReaction(f, zone);

      var infos = el("dl", { "class": "fiche-infos" });
      function ligne(t, v) { if (v) { infos.appendChild(el("dt", { texte: t })); infos.appendChild(el("dd", { texte: v, style: "white-space:pre-line" })); } }
      ligne("Adresse", [f.adresse, [f.code_postal, f.ville].filter(Boolean).join(" ")].filter(Boolean).join(", "));

      var actions = el("p", { "class": "fiche-actions" });
      function action(href, libelle, classe, type) {
        if (!href) return;
        var a = el("a", { "class": classe, href: href, texte: libelle });
        if (/^https:/.test(href)) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
        a.addEventListener("click", function () { E.compter("fiche", f.slug, type); });
        actions.appendChild(a);
      }

      if (f.niveau !== "recommande") {
        zone.appendChild(infos);
        evenementsOrganisateur(f, zone);
        action(itineraireHref(f), "Itinéraire", "btn btn-ghost", "clic_itineraire");
        zone.appendChild(actions);
        zone.appendChild(el("p", { "class": "note", texte: (f.categorie === "evenement" ? "Organisateur référencé" : "Commerce référencé") + " : présent dans le guide, sans recommandation éditoriale. Sa fiche est volontairement simplifiée." }));
        return;
      }

      var CUISINES = { africaine: "Africaine", antillaise: "Antillaise", caribeenne: "Caribéenne" };
      var SERVICES = E.SERVICES, P = E.profil(f.categorie);
      if (f.cuisine) ligne("Cuisine", (CUISINES[f.cuisine] || f.cuisine) + (f.origine ? " — " + f.origine : ""));
      if (f.categorie === "evenement" && f.types_evenements && f.types_evenements.length) {
        var types = f.types_evenements.map(function (k) { return k === "autres" && f.type_precision ? f.type_precision : E.TYPES_EVENEMENT[k] || k; });
        ligne("Types d'événements", types.join(" · "));
      }
      ligne("Horaires", f.horaires);
      ligne("Gamme de prix", f.gamme_prix);
      if (f.services && f.services.length) ligne("Services", f.services.map(function (s) { return SERVICES[s] || s; }).join(" · "));
      var ACCES = { acces_fauteuil: "Accès en fauteuil roulant", toilettes_adaptees: "Toilettes adaptées" };
      if (f.accessibilite && f.accessibilite.length) ligne("Accessibilité", f.accessibilite.map(function (s) { return ACCES[s] || s; }).join(" · "));
      if (f.specialites && f.specialites.length) ligne(P.specialites, f.specialites.join(" · "));
      if (f.reservation_type === "sans_rdv") ligne("Rendez-vous", "Sans rendez-vous");
      ligne("Téléphone", f.telephone);
      zone.appendChild(infos);
      evenementsOrganisateur(f, zone);

      if (f.description) f.description.split(/\n{2,}/).forEach(function (p) { zone.appendChild(el("p", { "class": "fiche-texte", texte: p })); });
      if (f.histoire) { zone.appendChild(el("h2", { texte: "Notre histoire" })); zone.appendChild(el("p", { "class": "fiche-texte", texte: f.histoire })); }
      blocReco(f.recommandation, zone, f.categorie === "evenement" ? "Pourquoi nous recommandons cet organisateur" : "Pourquoi nous recommandons cette adresse");

      var reserver = f.reservation_type === "telephone" ? telephoneHref(f.telephone) : f.reservation_type === "sans_rdv" ? null : E.lienSur(f.reservation);
      var rdv = f.categorie === "coiffure" || f.categorie === "beaute";
      action(reserver, f.categorie === "evenement" ? "Billetterie" : rdv ? "Prendre rendez-vous" : "Réserver", "btn", "clic_contact");
      action(telephoneHref(f.telephone), "Appeler", "btn btn-ghost", "clic_contact");
      action(whatsappHref(f.whatsapp), "WhatsApp", "btn btn-ghost", "clic_contact");
      action(itineraireHref(f), "Itinéraire", "btn btn-ghost", "clic_itineraire");
      action(E.lienSur(f.site_web), "Site web", "btn btn-ghost", "clic_contact");
      action(E.lienSur(f.instagram), "Instagram", "btn btn-ghost", "clic_contact");
      var R = f.reseaux && typeof f.reseaux === "object" ? f.reseaux : {};
      var NOMS_RESEAUX = { facebook: "Facebook", tiktok: "TikTok", youtube: "YouTube" };
      Object.keys(R).forEach(function (k) { if (NOMS_RESEAUX[k]) action(E.lienSur(R[k]), NOMS_RESEAUX[k], "btn btn-ghost", "clic_contact"); });
      action(E.lienSur(f.carte), f.categorie === "evenement" ? "Voir la carte" : P.carteBouton, "btn btn-ghost", "clic_contact");
      if (actions.childNodes.length) zone.appendChild(actions);

      if (f.photos && f.photos.length) {
        var galerie = el("div", { "class": "galerie" }); zone.appendChild(galerie);
        f.photos.forEach(function (p) { E.urlPhoto(p).then(function (u) { if (u) galerie.appendChild(el("img", { src: u, alt: "Photo de " + f.nom, loading: "lazy" })); }); });
      }
    }).catch(function (e) {
      if (e && e.message === "fiche_introuvable") { zone.textContent = "Cette fiche n'existe pas ou n'est plus visible."; return; }
      erreur(zone, e);
    });
  }

  /* ---------- Événements (lot D) ---------- */
  function texteDateEv(e) {
    if (!e.debut) return "";
    var fin = "";
    if (e.fin) {
      var memeJour = E.dateLisible(e.fin) === E.dateLisible(e.debut);
      fin = " → " + (memeJour ? new Date(e.fin).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }) : E.dateLisible(e.fin, true));
    }
    return E.dateLisible(e.debut, true) + fin;
  }
  function ligneStatut(e) { return e.statut_public && e.statut_public !== "programme" ? E.STATUTS_EVENEMENT[e.statut_public] : null; }
  // Fiche d'un organisateur : événements listés (nom, date, ville, type, statut), lien seulement vers une page détaillée.
  function evenementsOrganisateur(f, zone) {
    if (f.categorie !== "evenement") return;
    zone.appendChild(el("h2", { texte: "Ses événements à venir" }));
    var evs = f.evenements || [];
    if (!evs.length) { zone.appendChild(el("p", { "class": "info", texte: "Aucun événement à venir pour le moment." })); return; }
    var ul = el("ul", { "class": "evenements-fiche" });
    evs.forEach(function (e) {
      var statut = ligneStatut(e);
      var titre = e.detaille ? el("a", { href: "../evenement/?e=" + encodeURIComponent(e.slug), texte: e.titre }) : el("strong", { texte: e.titre });
      if (e.statut_public === "annule") titre.className = "statut-annule";
      ul.appendChild(el("li", {}, [
        el("span", { "class": "date-evenement", texte: texteDateEv(e) }), el("br"), titre,
        el("span", { "class": "info", texte: " · " + [e.ville, E.TYPES_EVENEMENT[e.type_principal] + (e.type_precision ? " (" + e.type_precision + ")" : "")].filter(Boolean).join(" · ") }),
        statut ? el("span", { "class": "pastille pastille-statut", texte: statut, style: "margin-left:.5rem" }) : null]));
    });
    zone.appendChild(ul);
  }
  // Agenda : événements à venir avec une page détaillée.
  // Les événements à venir ne s'affichent que si la catégorie « Événements » est choisie (demande de Léonie, 14-12-2026).
  var nbAgenda = 0;
  function majAgenda() {
    var bloc = $("bloc-agenda"); if (!bloc) return;
    bloc.hidden = !(nbAgenda && $("filtre-categorie").value === "evenement");
  }
  function chargerAgenda() {
    var bloc = $("bloc-agenda"); if (!bloc) return;
    E.rpc("testeur_agenda").then(function (evs) {
      var ul = $("agenda"); ul.textContent = "";
      nbAgenda = evs.length; majAgenda();
      evs.forEach(function (e) {
        var a = el("a", { href: "evenement/?e=" + encodeURIComponent(e.slug), "class": "carte-lien" });
        vignette({ nom: e.titre, photo_principale: e.visuel }, a);
        var statut = ligneStatut(e);
        a.appendChild(el("div", { "class": "carte-corps" }, [
          el("p", { "class": "pastilles" }, [el("span", { "class": "pastille", texte: E.TYPES_EVENEMENT[e.type_principal] || "Événement" }),
            e.niveau === "recommande" ? el("span", { "class": "pastille pastille-reco", texte: "Sélection AfroMap" }) : null,
            statut ? el("span", { "class": "pastille pastille-statut", texte: statut }) : null]),
          el("h3", { texte: e.titre, "class": e.statut_public === "annule" ? "statut-annule" : null }),
          el("p", { "class": "date-evenement", texte: texteDateEv(e) }),
          el("p", { "class": "carte-lieu", texte: [[e.code_postal, e.ville].filter(Boolean).join(" "), e.organisateur].filter(Boolean).join(" · ") })]));
        ul.appendChild(el("li", { "class": "carte" }, [a]));
      });
    }).catch(function () { nbAgenda = 0; bloc.hidden = true; });
  }
  // Page détaillée d'un événement.
  function chargerEvenement() {
    var slug = new URLSearchParams(location.search).get("e") || "", zone = $("evenement");
    if (!/^[a-z0-9-]{1,80}$/.test(slug)) { zone.textContent = "Cet événement n'existe pas."; return; }
    E.rpc("testeur_evenement", { p_slug: slug }).then(function (e) {
      document.title = e.titre + " — Version de test AfroMap";
      zone.textContent = "";
      try { if (!sessionStorage.getItem("vu-ev:" + slug)) { sessionStorage.setItem("vu-ev:" + slug, "1"); E.compter("evenement", slug, "consultation"); } } catch (x) {}
      var tete = el("div", { "class": "fiche-tete" });
      vignette({ nom: e.titre, photo_principale: e.visuel }, tete);
      var statut = ligneStatut(e);
      tete.appendChild(el("div", {}, [
        el("p", { "class": "pastilles" }, [el("span", { "class": "pastille", texte: E.TYPES_EVENEMENT[e.type_principal] || "Événement" }),
          e.niveau === "recommande" ? el("span", { "class": "pastille pastille-reco", texte: "Sélection AfroMap" }) : null,
          statut ? el("span", { "class": "pastille pastille-statut", texte: statut }) : null]),
        el("h1", { texte: e.titre, "class": e.statut_public === "annule" ? "statut-annule" : null }),
        el("p", { "class": "fiche-sous-titre", texte: texteDateEv(e) })]));
      zone.appendChild(tete);
      var o = e.organisateur || {};
      if (o.nom) zone.appendChild(el("p", { "class": "organise-par" }, ["Organisé par ", o.slug ? el("a", { href: "../fiche/?f=" + encodeURIComponent(o.slug), texte: o.nom }) : el("strong", { texte: o.nom }),
        o.niveau === "recommande" ? el("span", { "class": "pastille pastille-reco", texte: "Sélection AfroMap", style: "margin-left:.5rem" }) : null]));
      if (statut) zone.appendChild(el("p", { "class": "alerte", texte: statut === "Annulé" ? "Cet événement est annulé." : "Cet événement est reporté. Vérifiez la date auprès de l'organisateur." }));
      var infos = el("dl", { "class": "fiche-infos" });
      function ligne(t, v) { if (v) { infos.appendChild(el("dt", { texte: t })); infos.appendChild(el("dd", { texte: v, style: "white-space:pre-line" })); } }
      if (e.type_precision) ligne("Type", e.type_precision);
      ligne("Lieu", e.lieu);
      ligne("Adresse", [e.adresse, [e.code_postal, e.ville].filter(Boolean).join(" ")].filter(Boolean).join(", "));
      ligne("Entrée", e.gratuit === true ? "Gratuite" : e.gratuit === false ? "Payante" + (e.prix_entree ? " — " + e.prix_entree : "") : e.prix_entree);
      ligne("Téléphone", e.contact_telephone);
      ligne("E-mail", e.contact_email);
      zone.appendChild(infos);
      if (e.description) e.description.split(/\n{2,}/).forEach(function (p) { zone.appendChild(el("p", { "class": "fiche-texte", texte: p })); });
      blocReco(e.niveau === "recommande" ? e.recommandation : null, zone, "Pourquoi nous recommandons cet événement");
      var actions = el("p", { "class": "fiche-actions" });
      function action(href, libelle, classe, type) {
        if (!href) return;
        var a = el("a", { "class": classe, href: href, texte: libelle });
        if (/^https:/.test(href)) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
        a.addEventListener("click", function () { E.compter("evenement", slug, type); });
        actions.appendChild(a);
      }
      if (e.statut_public !== "annule") action(E.lienSur(e.billetterie), "Billetterie", "btn", "clic_contact");
      action(telephoneHref(e.contact_telephone), "Appeler", "btn btn-ghost", "clic_contact");
      action(e.contact_email && /^[^\s@]+@[^\s@]+$/.test(e.contact_email) ? "mailto:" + e.contact_email : null, "Écrire", "btn btn-ghost", "clic_contact");
      action(itineraireHref(e), "Itinéraire", "btn btn-ghost", "clic_itineraire");
      if (actions.childNodes.length) zone.appendChild(actions);
    }).catch(function (err) {
      if (err && err.message === "evenement_introuvable") { zone.textContent = "Cet événement n'existe pas ou n'est plus visible."; return; }
      erreur(zone, err);
    });
  }

  /* ---------- Profil à la première connexion ---------- */
  var MESSAGES_PROFIL = {
    "champ_invalide:pseudo": "Le pseudo doit compter 2 à 30 caractères : lettres, chiffres, espaces, points ou tirets.",
    "champ_invalide:zone": "Choisissez votre ville ou votre département dans la liste.",
    "champ_invalide:genre": "Choix de genre non reconnu.",
    "pseudo_pris": "Ce pseudo est déjà utilisé. Choisissez-en un autre."
  };
  function remplirZones(select, valeur) {
    return E.rpc("zones_liste").then(function (zones) {
      var groupes = { paris: el("optgroup", { label: "Paris" }), idf: el("optgroup", { label: "Île-de-France" }), autre: el("optgroup", { label: "Autres départements" }) };
      zones.forEach(function (z) { if (groupes[z.groupe]) groupes[z.groupe].appendChild(el("option", { value: z.code, texte: z.libelle })); });
      ["paris", "idf", "autre"].forEach(function (g) { select.appendChild(groupes[g]); });
      if (valeur) select.value = valeur;
    });
  }
  function enregistrerProfil(f, msg, apres) {
    var g = f.querySelector("input[type=radio]:checked");
    msg.className = "info"; msg.textContent = "Enregistrement…";
    return E.rpc("testeur_enregistrer_profil", { p_pseudo: f.querySelector("[data-champ=pseudo]").value, p_zone: f.querySelector("[data-champ=zone]").value, p_genre: g ? g.value : null })
      .then(function (p) { msg.textContent = ""; apres(p); })
      .catch(function (e) { msg.className = "alerte"; msg.textContent = MESSAGES_PROFIL[e && e.message] || "L'enregistrement n'a pas abouti. Réessayez."; });
  }
  function brancherProfilInitial() {
    var f = $("form-profil");
    if (f.dataset.branche) return; f.dataset.branche = "1";
    $("p-pseudo").setAttribute("data-champ", "pseudo"); $("p-zone").setAttribute("data-champ", "zone");
    remplirZones($("p-zone"));
    f.addEventListener("submit", function (ev) { ev.preventDefault(); enregistrerProfil(f, $("profil-message"), demarrerSession); });
  }

  /* ---------- Connexion ---------- */
  function brancherOnglets() {
    var ol = $("onglet-lien"), om = $("onglet-mdp"); if (!ol) return;
    function choisir(mdp) {
      ol.setAttribute("aria-selected", mdp ? "false" : "true"); om.setAttribute("aria-selected", mdp ? "true" : "false");
      $("form-connexion").hidden = mdp; $("form-mdp").hidden = !mdp;
    }
    ol.addEventListener("click", function () { choisir(false); });
    om.addEventListener("click", function () { choisir(true); });
    $("form-mdp").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var msg = $("mdp-message"), b = ev.target.querySelector("button");
      b.disabled = true; msg.textContent = "Connexion…";
      E.connexionMotDePasse($("mdp-email").value.trim(), $("mdp-mot").value).then(function () {
        $("mdp-mot").value = ""; msg.textContent = ""; b.disabled = false; demarrerSession();
      }).catch(function (e) {
        b.disabled = false;
        msg.textContent = e && e.code === "trop" ? "Trop d'essais. Patientez quelques minutes ou utilisez le lien par e-mail."
          : "Adresse ou mot de passe incorrect, ou mot de passe pas encore choisi. Vous pouvez utiliser le lien par e-mail.";
      });
    });
  }

  /* ---------- Page « Mon profil » ---------- */
  function pageProfil() {
    E.rpc("testeur_profil").then(function (p) {
      if (!p) { location.href = "../"; return; }
      vue("vue-mon-profil");
      var f = $("form-mon-profil");
      $("m-pseudo").value = p.pseudo;
      remplirZones($("m-zone"), p.zone);
      f.querySelectorAll("input[type=radio]").forEach(function (r) { r.checked = (r.value === p.genre); });
      f.addEventListener("submit", function (ev) {
        ev.preventDefault();
        enregistrerProfil(f, $("mon-profil-message"), function () { $("mon-profil-message").className = "succes"; $("mon-profil-message").textContent = "Profil enregistré."; });
      });
      $("btn-genre-effacer").addEventListener("click", function () { f.querySelectorAll("input[type=radio]").forEach(function (r) { r.checked = false; }); });
      chargerFavoris();
    }).catch(function (e) { erreur($("mon-profil-message") || $("vue-chargement"), e); });

    $("form-mot-de-passe").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var m1 = $("mp-1").value, m2 = $("mp-2").value, msg = $("mot-de-passe-message");
      msg.className = "alerte";
      if (m1.length < 10) { msg.textContent = "Le mot de passe doit compter au moins 10 caractères."; return; }
      if (m1 !== m2) { msg.textContent = "Les deux saisies ne sont pas identiques."; return; }
      msg.className = "info"; msg.textContent = "Enregistrement…";
      E.definirMotDePasse(m1).then(function () {
        $("mp-1").value = ""; $("mp-2").value = "";
        msg.className = "succes"; msg.textContent = "Mot de passe enregistré. Vous pourrez vous connecter avec votre adresse e-mail et ce mot de passe.";
      }).catch(function (e) {
        msg.className = "alerte";
        msg.textContent = e && e.code === "faible" ? "Ce mot de passe est trop simple. Choisissez-en un plus long ou plus varié."
          : e && e.code === "identique" ? "C'est déjà votre mot de passe actuel."
          : e && e.code === "session" ? "Votre session a pris fin. Reconnectez-vous, puis recommencez."
          : "L'enregistrement n'a pas abouti. Réessayez.";
      });
    });

    $("form-supprimer").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var msg = $("supprimer-message");
      if ($("conf-supprimer").value.trim() !== "SUPPRIMER") { msg.className = "alerte"; msg.textContent = "Saisissez SUPPRIMER en majuscules pour confirmer."; return; }
      msg.className = "info"; msg.textContent = "Suppression en cours…";
      E.rpc("compte_supprimer", { p_confirmation: "SUPPRIMER" }).then(function () {
        E.effacerSession();
        try { sessionStorage.clear(); } catch (e) {}
        vue("vue-supprime");
        document.querySelectorAll(".entete-actions").forEach(function (n) { n.hidden = true; });
      }).catch(function (e) {
        msg.className = "alerte";
        msg.textContent = e && e.message === "suppression_par_contact"
          ? "Votre compte sert aussi à un autre espace AfroMap : écrivez à contact@afromap.fr pour le supprimer."
          : "La suppression n'a pas abouti. Réessayez ou écrivez à contact@afromap.fr.";
      });
    });
  }
  function chargerFavoris() {
    var l = $("favoris"), info = $("favoris-info");
    E.rpc("testeur_mes_favoris").then(function (fav) {
      l.textContent = "";
      info.textContent = fav.length ? "" : "Vous n'avez pas encore de favori. Ajoutez-en depuis une fiche avec « ☆ Ajouter aux favoris ».";
      fav.forEach(function (f) {
        var a = el("a", { href: "../fiche/?f=" + encodeURIComponent(f.slug), "class": "carte-lien" });
        vignette(f, a);
        a.appendChild(el("div", { "class": "carte-corps" }, [
          el("p", { "class": "pastilles" }, [el("span", { "class": "pastille", texte: E.CATEGORIES[f.categorie] || "" })]),
          el("h3", { texte: f.nom }), el("p", { "class": "carte-lieu", texte: [f.code_postal, f.ville].filter(Boolean).join(" ") })]));
        l.appendChild(el("li", { "class": "carte" }, [a]));
      });
    }).catch(function () { info.textContent = "Vos favoris n'ont pas pu être chargés."; });
  }

  /* ---------- Démarrage ---------- */
  function demarrerSession() {
    vue("vue-chargement");
    E.rpc("fondateur_moi").then(function (moi) {
      MOI = moi;
      var acces = moi.admin || (moi.roles && moi.roles.length > 0);
      if (!acces) { vue("vue-sans-acces"); return; }
      document.querySelectorAll("[data-profil]").forEach(function (a) { a.hidden = !estTesteur(); });
      if ($("vue-mon-profil")) { if (estTesteur()) pageProfil(); else vue("vue-sans-acces"); return; }
      var profil = estTesteur() ? E.rpc("testeur_profil") : Promise.resolve(true);
      return profil.then(function (p) {
        if (!p) {
          if ($("vue-profil")) { vue("vue-profil"); brancherProfilInitial(); } else location.href = "../";
          return;
        }
        if (!moi.tests_ouverts && !moi.admin) { vue("vue-bientot"); return; }
        if ($("vue-fiche")) { vue("vue-fiche"); chargerFiche(); return; }
        if ($("vue-evenement")) { vue("vue-evenement"); chargerEvenement(); return; }
        vue("vue-guide");
        chargerListe(); chargerAgenda();
      });
    }).catch(function (e) {
      if (e && e.code === "session") { E.effacerSession(); vue("vue-connexion"); } else vue("vue-sans-acces");
    });
  }

  function demarrer() {
    document.querySelectorAll("[data-questionnaire]").forEach(function (a) {
      if (E.C.questionnaire) { a.href = E.C.questionnaire; a.hidden = false; } else a.hidden = true;
    });
    document.querySelectorAll("[data-deconnexion]").forEach(function (b) { b.addEventListener("click", E.deconnecter); });
    var retour = E.sessionDepuisAdresse();
    if (retour && retour.erreur && $("connexion-message")) $("connexion-message").textContent = "Ce lien de connexion n'est plus valable. Demandez-en un nouveau ci-dessous.";
    E.brancherConnexion("testeurs", "Si cette adresse fait partie des testeuses et testeurs sélectionnés, un lien de connexion vient de vous être envoyé. Pensez à regarder dans vos courriers indésirables.");
    brancherOnglets();
    if ($("form-recherche")) {
      $("form-recherche").addEventListener("submit", function (ev) { ev.preventDefault(); chargerListe(); });
      $("filtre-categorie").addEventListener("change", function () { majAgenda(); chargerListe(); });
      $("btn-autour").addEventListener("click", autourDeMoi);
    }
    E.sessionValide().then(function (s) { if (!s) vue("vue-connexion"); else demarrerSession(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer); else demarrer();
})();
