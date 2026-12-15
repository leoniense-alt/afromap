/* AfroMap — espace fondateurs : ouverture du compte, saisie de la fiche, photos, envoi pour relecture.
   Toutes les règles (rôle, champs, états, photos) sont contrôlées par le serveur ; cette page ne fait qu'afficher. */
(function () {
  "use strict";
  var E = window.AfroMapEspace, $ = E.$, el = E.el;
  var VUES = ["vue-chargement", "vue-connexion", "vue-sans-acces", "vue-testeur", "vue-fiche"];
  var CHAMPS = ["nom", "categorie", "sous_titre", "description", "adresse", "code_postal", "ville", "horaires",
                "evenement_nom", "evenement_date", "evenement_lieu", "site_web", "instagram", "reservation",
                "telephone", "whatsapp", "histoire", "cuisine", "origine", "gamme_prix", "carte", "reservation_type",
                "type_precision"];
  var GRILLE = [ // Référentiel V1.6 §10.2 : référencé gratuit, recommandé gratuit, Basique
    ["Nom, adresse, photo principale, statut", 1, 1, 1], ["Description", 0, 1, 1], ["Notre histoire", 0, 1, 1], ["Horaires", 0, 1, 1],
    ["Téléphone et WhatsApp", 0, 1, 1], ["Site internet et réseaux sociaux", 0, 1, 1], ["Galerie de photos", 0, 1, 1],
    ["Spécialités et prestations", 0, 1, 1], ["Carte, menu ou catalogue", 0, 1, 1], ["Réservation externe", 0, 1, 1],
    ["Bouton d'itinéraire", 0, 1, 1], ["Gestion de la fiche", 1, 1, 1], ["Statistiques de consultations", 0, 0, 1],
    ["Statistiques de clics vers les contacts", 0, 0, 1], ["Statistiques de clics vers les itinéraires", 0, 0, 1]];
  var position = { cle: null, lat: null, lon: null };
  var LIBELLES = {
    nom: "le nom du commerce", categorie: "la catégorie", sous_titre: "la phrase de présentation",
    description: "la présentation", specialites: "les spécialités, produits ou prestations", adresse: "l'adresse", code_postal: "le code postal (5 chiffres)",
    ville: "la ville", horaires: "les horaires", evenement_nom: "le nom de l'événement", evenement_date: "la date de l'événement",
    evenement_lieu: "le lieu de l'événement", site_web: "le site web (adresse commençant par https://)",
    instagram: "le compte Instagram (par exemple @moncommerce ; le lien d'une publication ne convient pas)", reservation: "le lien de réservation (adresse commençant par https://)",
    photo_principale: "la photo principale", autorisation_photos: "l'autorisation d'afficher les photos",
    telephone: "le téléphone (chiffres, espaces, points ou tirets)", whatsapp: "le numéro WhatsApp (chiffres, espaces, points ou tirets)",
    histoire: "« Notre histoire » (2 000 caractères au plus)", cuisine: "la cuisine", origine: "le pays ou la région (80 caractères au plus)",
    gamme_prix: "la gamme de prix", services: "les services", accessibilite: "l'accessibilité",
    carte: "le lien de la carte, des tarifs ou du catalogue (adresse commençant par https://)", reservation_type: "le mode de réservation",
    reservation_telephone: "le téléphone : il est nécessaire pour la réservation par téléphone",
    reservation_lien: "le lien de réservation : il est nécessaire pour réserver sur un site ou une plateforme",
    reseaux: "les réseaux sociaux", reseau_facebook: "le lien Facebook (page facebook.com)",
    reseau_tiktok: "le lien TikTok (par exemple https://www.tiktok.com/@moncompte)", reseau_youtube: "le lien YouTube (page youtube.com)",
    types_evenements: "les types d'événements que vous organisez (au moins un)", type_precision: "la précision du type « Autres »",
    coordonnees: "l'adresse", photos_limite: "le nombre de photos : l'offre gratuite des organisateurs en permet 3 au plus, photo principale comprise"
  };
  var CHAMP_ERREUR = { photos_limite: "photos", reservation_telephone: "telephone", reservation_lien: "reservation", reseau_facebook: "reseau-facebook",
                       reseau_tiktok: "reseau-tiktok", reseau_youtube: "reseau-youtube", coordonnees: "adresse" };
  var ETATS = {
    brouillon: ["Brouillon", "Votre fiche n'est visible que par vous. Complétez-la, puis envoyez-la pour relecture."],
    en_relecture: ["En relecture", "Merci ! AfroMap relit votre fiche. Vous recevrez un e-mail si une correction est nécessaire."],
    a_corriger: ["À corriger", null],
    validee: ["Validée", "Votre fiche est validée. Si vous la modifiez, la version validée reste visible jusqu'à la relecture de vos changements."],
    retiree: ["Retirée", "Cette fiche a été retirée. Pour toute question, répondez à notre dernier e-mail."]
  };
  var fiche = null, photoPrincipale = null, photos = [], verrouillee = false, maxAutres = 4;

  function vue(id) {
    E.montrer(id, VUES);
    document.querySelector(".entete-actions").hidden = (id === "vue-connexion" || id === "vue-chargement");
  }

  function messageErreur(e) {
    var m = (e && e.message) || "";
    if (e && e.code === "session") { E.effacerSession(); vue("vue-connexion"); return "Votre session a pris fin."; }
    if (m.indexOf("champs_manquants:") === 0) {
      return "Pour envoyer votre fiche, complétez : " + m.slice(17).split(",").map(function (c) { return LIBELLES[c] || c; }).join(", ") + ".";
    }
    if (m.indexOf("champ_invalide:") === 0) {
      var c = m.slice(15); return "Vérifiez " + (LIBELLES[c] || "les informations saisies") + ".";
    }
    if (m.indexOf("types_limite:") === 0) return "Votre offre permet " + m.slice(13) + " type" + (m.slice(13) === "1" ? "" : "s") + " d'événements au plus. Décochez-en pour enregistrer.";
    if (m === "photo_invalide") return "Une photo n'a pas pu être prise en compte. Envoyez-la de nouveau.";
    if (m === "etat_incompatible") return "Votre fiche est déjà en relecture.";
    if (m === "fiche_retiree") return "Cette fiche a été retirée : elle ne peut plus être modifiée.";
    return "L'opération n'a pas abouti. Réessayez dans un instant.";
  }

  /* ---------- Photos ---------- */
  function vignettePhoto(chemin, onRetirer) {
    var v = el("div", { "class": "photo-vignette" });
    E.urlPhoto(chemin).then(function (u) { if (u) v.insertBefore(el("img", { src: u, alt: "" }), v.firstChild); });
    if (onRetirer && !verrouillee) {
      var b = el("button", { type: "button", texte: "Retirer" });
      b.addEventListener("click", onRetirer);
      v.appendChild(b);
    }
    return v;
  }
  function afficherPhotos() {
    var zp = $("photo-principale"), zs = $("photos");
    zp.textContent = ""; zs.textContent = "";
    if (photoPrincipale) zp.appendChild(vignettePhoto(photoPrincipale, function () { photoPrincipale = null; enregistrer("Photo retirée."); }));
    photos.forEach(function (p, i) {
      zs.appendChild(vignettePhoto(p, function () { photos.splice(i, 1); enregistrer("Photo retirée."); }));
    });
    $("btn-ajouter-photo").hidden = photos.length >= maxAutres || verrouillee;
  }
  function choisirPhoto(principale, input) {
    var f = input.files && input.files[0]; input.value = "";
    if (!f) return;
    var msg = $("photo-message");
    msg.textContent = "Envoi de la photo…";
    E.envoyerPhoto(fiche.id, f).then(function (chemin) {
      if (principale) photoPrincipale = chemin; else photos.push(chemin);
      return enregistrer("Photo ajoutée.");
    }).catch(function (e) {
      msg.textContent = e && e.signale ? "La photo est envoyée, mais la fiche n'a pas pu être enregistrée : corrigez le champ indiqué ci-dessous, puis cliquez sur « Enregistrer le brouillon »."
        : e && e.code === "type" ? "Format non accepté : choisissez une photo JPEG, PNG ou WebP."
        : e && e.code === "taille" ? "Cette photo dépasse 2 Mo. Réduisez-la, puis réessayez."
        : "La photo n'a pas pu être envoyée. Réessayez dans un instant.";
    });
  }

  /* ---------- Fiche ---------- */
  function cochees(nom) {
    return Array.prototype.map.call(document.querySelectorAll("input[name=" + nom + "]:checked"), function (n) { return n.value; });
  }
  function cocher(nom, valeurs) {
    document.querySelectorAll("input[name=" + nom + "]").forEach(function (n) { n.checked = (valeurs || []).indexOf(n.value) !== -1; });
  }
  function lireFormulaire() {
    var p = {};
    CHAMPS.forEach(function (c) { p[c] = $("f-" + c).value; });
    p.specialites = $("f-specialites").value.split(",").map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 15);
    p.photo_principale = photoPrincipale;
    p.photos = photos;
    p.services = cochees("f-services");
    p.types_evenements = cochees("f-types_evenements");
    p.accessibilite = cochees("f-accessibilite");
    p.reseaux = {};
    document.querySelectorAll("[data-reseau]").forEach(function (n) { if (n.value.trim()) p.reseaux[n.getAttribute("data-reseau")] = n.value.trim(); });
    p.latitude = position.lat; p.longitude = position.lon;
    return p;
  }

  /* ---------- Position sur la carte (Base Adresse Nationale, autorisée le 14-12 : T11) ----------
     Seule l'adresse professionnelle du commerce est envoyée ; aucune donnée de compte. */
  function cleAdresse() {
    return [$("f-adresse").value, $("f-code_postal").value, $("f-ville").value].map(function (s) { return s.trim().toLowerCase(); }).join("|");
  }
  function afficherPosition(texte) { $("position-etat").textContent = texte; }
  function localiser() {
    var cle = cleAdresse(), adresse = $("f-adresse").value.trim(), cp = $("f-code_postal").value.trim(), ville = $("f-ville").value.trim();
    if (cle === position.cle) return Promise.resolve();
    if (!adresse || !/^[0-9]{5}$/.test(cp)) {
      position = { cle: cle, lat: null, lon: null };
      afficherPosition("Position sur la carte : indiquez l'adresse et le code postal pour que " + ($("f-categorie").value === "evenement" ? "votre activité" : E.profil($("f-categorie").value).votre) + " apparaisse dans « Autour de moi ».");
      return Promise.resolve();
    }
    var ctrl = window.AbortController ? new AbortController() : null, minuterie = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);
    var url = "https://data.geopf.fr/geocodage/search?index=address&limit=1&q=" + encodeURIComponent(adresse + " " + ville) + "&postcode=" + encodeURIComponent(cp);
    return fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error("ban"); return r.json(); })
      .then(function (j) {
        var f = j && j.features && j.features[0], c = f && f.geometry && f.geometry.coordinates;
        if (f && c && f.properties && f.properties.score >= 0.5 && f.properties.postcode === cp) {
          position = { cle: cle, lat: Math.round(c[1] * 1e6) / 1e6, lon: Math.round(c[0] * 1e6) / 1e6 };
          afficherPosition("Position sur la carte : trouvée (" + f.properties.label + ").");
        } else {
          position = { cle: cle, lat: null, lon: null };
          afficherPosition("Position sur la carte : adresse non reconnue. Vérifiez-la ; votre fiche peut être enregistrée quand même.");
        }
      }).catch(function () {
        // Service indisponible : on garde la dernière position connue, l'enregistrement continue.
        afficherPosition("Position sur la carte : le service d'adresses n'a pas répondu. Elle sera recherchée au prochain enregistrement.");
        position = { cle: null, lat: null, lon: null }; // l'adresse a changé : l'ancienne position ne vaut plus
      }).then(function () { clearTimeout(minuterie); });
  }

  // Libellés et champs selon la catégorie : organisateur d'événements ou commerce.
  // Libellés, services et réservation propres à chaque catégorie de commerce (validé le 14-12-2026).
  function majuscule(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function modeCategorie(cat, f) {
    var orga = cat === "evenement", P = E.profil(cat), rdv = !!P.resa && P.resaTypes.indexOf("sans_rdv") !== -1;
    $("vue-fiche").classList.toggle("mode-orga", orga);
    $("f-instagram").placeholder = orga ? "@mesevenements" : P.insta;
    $("bloc-restaurant").hidden = cat !== "restaurant";
    var MOTS = { votre: P.votre, Votre: majuscule(P.votre), nom: "Nom " + P.du + " *", phrase: majuscule(P.votre) + " en une phrase *",
      exemple: P.exemple, adresse: "Elle sert aussi à placer " + P.votre + " sur la carte : seule l'adresse " + P.du + " est envoyée",
      contact: P.contact, tel: "Téléphone " + P.du, site: P.site, insta: P.insta,
      accord: !P.resa ? "" : rdv ? " et la prise de rendez-vous par téléphone n'apparaît pas" : " et la réservation par téléphone n'apparaît pas" };
    document.querySelectorAll("[data-mot]").forEach(function (n) { n.textContent = MOTS[n.getAttribute("data-mot")]; });
    $("lib-specialites").textContent = P.specialites; $("aide-specialites").textContent = P.specAide;
    $("lib-carte").textContent = P.carte; $("aide-carte").textContent = P.carteAide;
    // Services : seuls ceux de la catégorie sont proposés.
    var garde = f ? (f.services || []) : cochees("f-services"), fs = $("fs-services");
    fs.querySelectorAll("label").forEach(function (n) { n.remove(); });
    P.services.forEach(function (k) {
      var c = el("input", { type: "checkbox", name: "f-services", value: k }); c.checked = garde.indexOf(k) !== -1; c.disabled = verrouillee;
      fs.appendChild(el("label", { "class": "case" }, [c, " " + E.SERVICES[k]]));
    });
    // Réservation ou rendez-vous ; aucun pour les épiceries et les boutiques de cosmétiques.
    document.querySelectorAll(".champ-resa").forEach(function (n) { n.hidden = !P.resa; });
    var sel = $("f-reservation_type"), v = f ? (f.reservation_type || "") : sel.value;
    sel.innerHTML = "";
    if (P.resa) {
      $("lib-reservation_type").textContent = P.resa; $("lib-reservation").textContent = P.resaLien;
      $("aide-reservation").textContent = rdv ? "Si les rendez-vous se prennent sur votre site ou sur une plateforme." : "Si vous réservez sur votre site ou sur une plateforme.";
      sel.appendChild(el("option", { value: "", texte: rdv ? "Non indiqué" : "Pas de réservation" }));
      P.resaTypes.forEach(function (k) { sel.appendChild(el("option", { value: k, texte: E.MODES_RESA[k] })); });
      sel.value = P.resaTypes.indexOf(v) !== -1 ? v : "";
    } else { sel.appendChild(el("option", { value: "", texte: "" })); $("f-reservation").value = ""; }
    majPrecision();
  }
  function majPrecision() {
    $("champ-type-precision").hidden = cochees("f-types_evenements").indexOf("autres") === -1;
  }
  // Nombre de types selon l'offre (gratuite 1, Événement Pro 3) ; le serveur contrôle aussi.
  var maxTypes = 1;
  function limiterTypes() {
    var n = cochees("f-types_evenements").length;
    document.querySelectorAll("input[name=f-types_evenements]").forEach(function (c) { c.disabled = verrouillee || (!c.checked && n >= maxTypes); });
    $("types-aide").textContent = (maxTypes === 1 ? "Votre offre gratuite permet 1 type." : "Votre offre permet " + maxTypes + " types.")
      + " " + n + " / " + maxTypes + " choisi" + (n > 1 ? "s" : "") + "." + (maxTypes === 1 ? " Événement Pro : 3 types." : "");
  }
  function remplirTypes() {
    var fs = $("types-evenements");
    Object.keys(E.TYPES_EVENEMENT).forEach(function (k) {
      var c = el("input", { type: "checkbox", name: "f-types_evenements", value: k });
      c.addEventListener("change", function () { majPrecision(); limiterTypes(); });
      fs.appendChild(el("label", { "class": "case" }, [c, " " + E.TYPES_EVENEMENT[k]]));
    });
  }

  function afficherOffre(f) {
    var reco = f.statut_editorial === "recommande", b = $("statut-editorial");
    b.textContent = reco ? "Recommandé — Sélection AfroMap" : "Référencé";
    b.className = "etat " + (reco ? "etat-validee" : "");
    $("statut-explication").textContent = reco
      ? majuscule(E.profil(f.categorie).votre) + " bénéficie de la recommandation éditoriale Sélection AfroMap : votre fiche complète est présentée."
      : f.categorie === "evenement"
        ? "Vous êtes référencé : la fiche présentée se limite au nom, à la ville, à la photo principale, au statut et à la liste de vos événements. Vous pouvez tout de même tout renseigner ; ces informations apparaîtront si AfroMap vous recommande."
        : majuscule(E.profil(f.categorie).votre) + " est référencé : la fiche présentée se limite au nom, à l'adresse, à la photo principale et au statut. Vous pouvez tout de même tout renseigner ; ces informations apparaîtront si AfroMap vous recommande.";
    var tb = $("grille-offre"); if (!tb || tb.childNodes.length) return;
    GRILLE.forEach(function (l) {
      var tr = el("tr", {}, [el("th", { scope: "row", texte: l[0] })]);
      [1, 2, 3].forEach(function (i) { tr.appendChild(el("td", { texte: l[i] ? "✓" : "—", "aria-label": l[i] ? "Oui" : "Non" })); });
      tb.appendChild(tr);
    });
  }

  function verrouiller(oui) {
    verrouillee = oui;
    document.querySelectorAll("#form-fiche input, #form-fiche select, #form-fiche textarea, #form-fiche button").forEach(function (n) { n.disabled = oui; });
    limiterTypes();
  }

  function afficherFiche(f) {
    fiche = f;
    $("fiche-titre").textContent = f.nom ? "Ma fiche · " + f.nom : "Ma fiche";
    CHAMPS.forEach(function (c) { $("f-" + c).value = f[c] || ""; });
    $("f-specialites").value = (f.specialites || []).join(", ");
    $("f-autorisation-photos").checked = !!f.autorisation_photos;
    $("f-autorisation-testeurs").checked = !!f.autorisation_testeurs;
    $("f-autorisation-coordonnees").checked = !!f.autorisation_coordonnees;
    cocher("f-services", f.services); cocher("f-accessibilite", f.accessibilite); cocher("f-types_evenements", f.types_evenements); limiterTypes();
    document.querySelectorAll("[data-reseau]").forEach(function (n) { n.value = (f.reseaux || {})[n.getAttribute("data-reseau")] || ""; });
    position = { cle: cleAdresse(), lat: f.latitude === null || f.latitude === undefined ? null : +f.latitude, lon: f.longitude === null || f.longitude === undefined ? null : +f.longitude };
    afficherPosition(position.lat !== null ? "Position sur la carte : enregistrée." : "Position sur la carte : pas encore trouvée. Elle est recherchée à l'enregistrement, à partir de l'adresse.");
    if (position.lat === null) position.cle = null;
    photoPrincipale = f.photo_principale || null;
    photos = (f.photos || []).slice();
    // Lot D : les événements se gèrent sur la page « Mes événements » ; l'ancien bloc d'un seul événement n'est plus affiché.
    $("bloc-evenement").hidden = true;
    modeCategorie(f.categorie, f);
    var orga = f.categorie === "evenement";
    $("lien-evenements").hidden = !orga; document.querySelector("[data-lien-evenements]").hidden = !orga;
    document.querySelector("[data-lien-stats]").hidden = false;
    $("offre-organisateur").hidden = !orga; $("offre-commerce").hidden = orga;
    afficherOffre(f);
    if (orga) E.rpc("organisateur_evenements").then(function (d) {
      maxAutres = d.offre === "evenement_pro" ? 4 : 2;
      maxTypes = (d.limites && d.limites.types) || 1; limiterTypes();
      $("titre-autres-photos").textContent = maxAutres === 2 ? "Autres photos (2 au plus avec l'offre gratuite)" : "Autres photos (4 au plus)";
      afficherPhotos();
    }).catch(function () {});
    else { maxAutres = 4; $("titre-autres-photos").textContent = "Autres photos (4 au plus)"; }

    var etat = ETATS[f.etat] || [f.etat, null];
    var badge = $("fiche-etat"); badge.textContent = etat[0]; badge.className = "etat etat-" + f.etat;
    $("fiche-explication").hidden = !etat[1]; $("fiche-explication").textContent = etat[1] || "";
    var com = $("fiche-commentaire");
    com.hidden = !(f.etat === "a_corriger" && f.commentaire_relecture);
    com.textContent = "";
    if (!com.hidden) { com.appendChild(el("strong", { texte: "Correction demandée par AfroMap : " })); com.appendChild(document.createTextNode(f.commentaire_relecture)); }

    verrouiller(f.etat === "retiree" || f.etat === "en_relecture");
    if (f.etat === "en_relecture") {
      var b = el("button", { type: "button", "class": "btn btn-ghost", texte: "Modifier ma fiche" });
      b.addEventListener("click", function () {
        verrouiller(false); b.remove(); afficherPhotos();
        $("fiche-message").textContent = "En enregistrant une modification, votre fiche quitte la relecture : pensez à l'envoyer de nouveau.";
      });
      $("fiche-explication").appendChild(el("br")); $("fiche-explication").appendChild(b);
    }
    $("btn-soumettre").hidden = f.etat === "en_relecture" || f.etat === "retiree" || f.etat === "validee";
    afficherPhotos();
  }

  // Message d'état : discret quand tout va bien, encadré et près du champ concerné en cas d'erreur.
  function effacerErreursChamps() {
    document.querySelectorAll(".erreur-champ").forEach(function (x) { x.remove(); });
    document.querySelectorAll("[aria-invalid=true]").forEach(function (x) { x.removeAttribute("aria-invalid"); x.removeAttribute("aria-describedby"); });
  }
  function informer(texte) { var msg = $("fiche-message"); msg.className = "info"; msg.textContent = texte; effacerErreursChamps(); }
  function signaler(e) {
    var msg = $("fiche-message"), m = (e && e.message) || "", texte = messageErreur(e);
    effacerErreursChamps();
    msg.className = "alerte";
    msg.textContent = texte;
    var champ = m.indexOf("champ_invalide:") === 0 ? m.slice(15) : m.indexOf("champs_manquants:") === 0 ? m.slice(17).split(",")[0] : null;
    if (champ && CHAMP_ERREUR[champ]) champ = CHAMP_ERREUR[champ];
    var n = champ && ($("f-" + champ) || $("f-" + champ.replace(/_/g, "-")) || document.querySelector("input[name=f-" + champ + "]"));
    if (n && !n.disabled) {
      var aide = el("span", { "class": "erreur-champ", id: "erreur-" + n.id, role: "alert", texte: texte });
      (n.type === "checkbox" || n.type === "file" ? (n.closest("fieldset") ? n.closest("fieldset").querySelector("legend") : n.closest(".carte-bloc").querySelector("h2")) : n).insertAdjacentElement("afterend", aide);
      n.setAttribute("aria-invalid", "true"); n.setAttribute("aria-describedby", aide.id);
      if (n.type !== "file") n.focus();
      aide.scrollIntoView({ block: "center", behavior: "smooth" });
    } else msg.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function enregistrer(texteOk) {
    informer("Enregistrement…");
    var autPhotos = $("f-autorisation-photos").checked, autTesteurs = $("f-autorisation-testeurs").checked, autCoord = $("f-autorisation-coordonnees").checked;
    return localiser().then(function () { return E.rpc("fondateur_enregistrer_fiche", { p: lireFormulaire() }); }).then(function (f) {
      var message = $("position-etat").textContent;
      afficherFiche(f);
      if (message) afficherPosition(message);
      // Les autorisations ne sont enregistrées qu'à l'envoi : on garde les cases cochées entre-temps.
      if (autPhotos && !$("f-autorisation-photos").disabled) $("f-autorisation-photos").checked = true;
      if (autTesteurs && !$("f-autorisation-testeurs").disabled) $("f-autorisation-testeurs").checked = true;
      if (autCoord && !$("f-autorisation-coordonnees").disabled) $("f-autorisation-coordonnees").checked = true;
      $("photo-message").textContent = "";
      informer(texteOk || "Brouillon enregistré.");
      return f;
    }).catch(function (e) { signaler(e); e.signale = true; throw e; });
  }

  function soumettre() {
    // Lire les cases AVANT l'enregistrement : le réaffichage de la fiche les remet à l'état connu du serveur.
    var autPhotos = $("f-autorisation-photos").checked, autTesteurs = $("f-autorisation-testeurs").checked, autCoord = $("f-autorisation-coordonnees").checked;
    enregistrer("…").then(function () {
      informer("Envoi pour relecture…");
      return E.rpc("fondateur_soumettre_fiche", {
        p_autorisation_photos: autPhotos,
        p_autorisation_testeurs: autTesteurs,
        p_autorisation_coordonnees: autCoord
      });
    }).then(function (f) {
      afficherFiche(f);
      informer("Votre fiche a été envoyée pour relecture. Merci !");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }).catch(function (e) { if (e && !e.signale) signaler(e); });
  }

  /* ---------- Démarrage ---------- */
  function chargerCompte() {
    E.rpc("fondateur_moi").then(function (moi) {
      var roles = moi.roles || [];
      document.querySelector("[data-lien-admin]").hidden = !moi.admin;
      document.querySelector("[data-lien-testeurs]").hidden = !(moi.admin || (roles.length > 0 && moi.tests_ouverts));
      if (roles.indexOf("commercant") !== -1) {
        return E.rpc("fondateur_ma_fiche").then(function (f) { vue("vue-fiche"); afficherFiche(f); });
      }
      if (roles.indexOf("testeur") !== -1) {
        $("testeur-titre").textContent = moi.prenom ? "Bienvenue, " + moi.prenom : "Bienvenue";
        $("testeur-bientot").hidden = !!moi.tests_ouverts;
        $("testeur-ouvert").hidden = !moi.tests_ouverts;
        return vue("vue-testeur");
      }
      if (moi.admin) { location.href = "../espace-admin/"; return; }
      vue("vue-sans-acces");
    }).catch(function (e) {
      if (e && e.code === "session") { E.effacerSession(); vue("vue-connexion"); return; }
      vue("vue-sans-acces");
    });
  }

  function demarrer() {
    document.querySelectorAll("[data-deconnexion]").forEach(function (b) { b.addEventListener("click", E.deconnecter); });
    var retour = E.sessionDepuisAdresse();
    if (retour && retour.erreur) $("connexion-retour").hidden = false;
    E.brancherConnexion("fondateurs", "Si cette adresse fait partie des fondateurs sélectionnés, un lien de connexion vient de vous être envoyé. Pensez à regarder dans vos courriers indésirables.");

    remplirTypes();
    $("f-categorie").addEventListener("change", function () {
      modeCategorie(this.value);
    });
    $("btn-enregistrer").addEventListener("click", function () { enregistrer().catch(function () {}); });
    $("btn-soumettre").addEventListener("click", soumettre);
    document.querySelectorAll("[data-choisir]").forEach(function (b) {
      b.addEventListener("click", function () { $(b.getAttribute("data-choisir")).click(); });
    });
    $("f-photo-principale").addEventListener("change", function () { choisirPhoto(true, this); });
    $("f-photos").addEventListener("change", function () { choisirPhoto(false, this); });

    E.sessionValide().then(function (s) { if (!s) vue("vue-connexion"); else chargerCompte(); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer); else demarrer();
})();
