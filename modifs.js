/* ==========================================================================
   Demande de correction (« Godji ») - present sur les 10 pages du site.
   Cree par Tony et Godji, decembre 2026.

   Un seul fichier pour tout le site :
     - les liens/boutons marques [data-godji] ouvrent la fenetre ;
     - sans JavaScript ils restent des liens vers l'avant-propos de l'accueil
       (index.html#mot-de-godji), donc la note reste atteignable ;
     - l'envoi part vers https://ubuntu.tail1ccb87.ts.net/api/correction
       (service abonnement/contact du VPS, point d'entree /correction).
   Rien n'est publie automatiquement : Tony recoit la demande, Godji applique.

   Tester sans publier : ouvrir une page avec ?godji=1 (la fenetre s'ouvre seule).
   ========================================================================== */
(function () {
    'use strict';

    var SERVICE = 'https://ubuntu.tail1ccb87.ts.net/api/correction';
    var LANGUE = (document.documentElement.lang || 'fr').toLowerCase().indexOf('en') === 0 ? 'en' : 'fr';

    var TEXTES = {
        fr: {
            titre: 'Signaler une correction',
            appel: "C'est la version de Tony, pas un document officiel. Une date fausse, un nom " +
                   "écorché, une photo au mauvais endroit ? Dis-le ici : Tony la reçoit et Godji l'applique.",
            page: 'Page concernée',
            section: 'Section (facultatif)',
            nature: 'Nature',
            natures: ['date', 'nom', 'photo', 'anecdote', 'lien', 'autre'],
            correction: 'Ce qu\'il faut corriger',
            nom: 'Ton prénom (facultatif)',
            email: 'Ton email (facultatif, pour te répondre)',
            fine: "Rien n'est publié automatiquement, et on ne garde que ce que tu écris ici.",
            envoyer: 'Envoyer',
            envoi: 'Envoi…',
            fermer: 'Fermer',
            vide: 'Écris au moins quelques mots sur ce qu\'il faut corriger.',
            emailInvalide: 'Cette adresse email ne semble pas valide.',
            ok: 'C\'est noté, merci ! Tony la reçoit et Godji l\'applique.',
            panne: "L'envoi a échoué. Réessaie dans un moment.",
            repere: 'Demande de correction'
        },
        en: {
            titre: 'Report a correction',
            appel: "This is Tony's version of the story, nothing official. A wrong date, a misspelled " +
                   "name, a photo in the wrong place? Tell us here: Tony gets it and Godji fixes it.",
            page: 'Page concerned',
            section: 'Section (optional)',
            nature: 'Kind',
            natures: ['date', 'name', 'photo', 'anecdote', 'link', 'other'],
            correction: 'What needs correcting',
            nom: 'Your first name (optional)',
            email: 'Your email (optional, so we can reply)',
            fine: 'Nothing is published automatically, and we only keep what you type here.',
            envoyer: 'Send',
            envoi: 'Sending…',
            fermer: 'Close',
            vide: 'Write at least a few words about what needs correcting.',
            emailInvalide: 'This email address does not look valid.',
            ok: 'Noted, thank you! Tony gets it and Godji applies it.',
            panne: 'Sending failed. Please try again shortly.',
            repere: 'Correction request'
        }
    };
    var T = TEXTES[LANGUE];

    var fond = null;          // la fenetre entiere
    var boite = null;         // la carte
    var formulaire = null;
    var etat = null;
    var boutonEnvoi = null;
    var dernierFocus = null;

    /* --- Contexte : quelle page, quelle section ? ------------------------- */
    function nomPage() {
        var chemin = location.pathname;
        var morceau = chemin.split('/').pop();
        if (!morceau || morceau === '') morceau = 'index.html';
        if (chemin.indexOf('/en/') !== -1) morceau = 'en/' + morceau;
        return decodeURIComponent(morceau);
    }

    // Le titre le plus proche de la zone lue au moment du clic : c'est la section
    // que la personne est en train de regarder, pas le debut de la page.
    function sectionCourante() {
        var titres = document.querySelectorAll('main h2, main h3, .periode-nom, .epoque-titre');
        var meilleur = null, distance = Infinity;
        for (var i = 0; i < titres.length; i++) {
            var d = Math.abs(titres[i].getBoundingClientRect().top - 120);
            if (d < distance) { distance = d; meilleur = titres[i]; }
        }
        return meilleur ? meilleur.textContent.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
    }

    /* --- Construction de la fenetre (une seule fois, au premier clic) ----- */
    function construire() {
        fond = document.createElement('div');
        fond.className = 'godji-fond';
        fond.setAttribute('role', 'dialog');
        fond.setAttribute('aria-modal', 'true');
        fond.setAttribute('aria-labelledby', 'godji-titre');
        fond.hidden = true;

        boite = document.createElement('div');
        boite.className = 'godji-boite';

        var fermer = document.createElement('button');
        fermer.type = 'button';
        fermer.className = 'godji-fermer';
        fermer.setAttribute('aria-label', T.fermer);
        fermer.innerHTML = '&times;';
        fermer.addEventListener('click', masquer);

        var titre = document.createElement('h3');
        titre.id = 'godji-titre';
        titre.textContent = T.titre;

        var appel = document.createElement('p');
        appel.className = 'godji-appel';
        appel.textContent = T.appel;

        formulaire = document.createElement('form');
        formulaire.noValidate = true;
        // Repli sans JS (et sans fetch) : le formulaire sait ou partir tout seul.
        formulaire.action = SERVICE;
        formulaire.method = 'post';

        // Langue de la page, lue par le service pour sa reponse.
        var champLangue = document.createElement('input');
        champLangue.type = 'hidden';
        champLangue.name = 'langue';
        champLangue.value = LANGUE;

        function champ(nom, etiquette, element) {
            var bloc = document.createElement('div');
            bloc.className = 'godji-champ';
            var label = document.createElement('label');
            label.setAttribute('for', 'godji-' + nom);
            label.textContent = etiquette;
            element.id = 'godji-' + nom;
            element.name = nom;
            bloc.appendChild(label);
            bloc.appendChild(element);
            return bloc;
        }

        var page = document.createElement('input');
        page.type = 'text';
        page.value = nomPage();
        var section = document.createElement('input');
        section.type = 'text';

        var duo1 = document.createElement('div');
        duo1.className = 'godji-duo';
        duo1.appendChild(champ('page', T.page, page));
        duo1.appendChild(champ('section', T.section, section));

        var nature = document.createElement('select');
        T.natures.forEach(function (libelle) {
            var option = document.createElement('option');
            option.value = libelle;
            option.textContent = libelle;
            nature.appendChild(option);
        });

        var message = document.createElement('textarea');
        message.required = true;
        message.rows = 4;

        var nom = document.createElement('input');
        nom.type = 'text';
        nom.autocomplete = 'name';
        var email = document.createElement('input');
        email.type = 'email';
        email.autocomplete = 'email';

        var duo2 = document.createElement('div');
        duo2.className = 'godji-duo';
        duo2.appendChild(champ('nom', T.nom, nom));
        duo2.appendChild(champ('email', T.email, email));

        // Piege a robots : invisible, doit rester vide (le service s'en sert).
        var piege = document.createElement('div');
        piege.className = 'godji-champ-piege';
        var labelPiege = document.createElement('label');
        labelPiege.setAttribute('for', 'godji-site-web');
        labelPiege.textContent = 'Ne pas remplir ce champ';
        var champPiege = document.createElement('input');
        champPiege.type = 'text';
        champPiege.id = 'godji-site-web';
        champPiege.name = 'site_web';
        champPiege.tabIndex = -1;
        champPiege.autocomplete = 'off';
        piege.appendChild(labelPiege);
        piege.appendChild(champPiege);

        var fine = document.createElement('p');
        fine.className = 'godji-fine';
        fine.textContent = T.fine;

        boutonEnvoi = document.createElement('button');
        boutonEnvoi.type = 'submit';
        boutonEnvoi.className = 'btn';
        boutonEnvoi.textContent = T.envoyer;

        etat = document.createElement('p');
        etat.className = 'godji-etat';
        etat.setAttribute('role', 'status');
        etat.setAttribute('aria-live', 'polite');

        var actions = document.createElement('div');
        actions.className = 'godji-actions';
        actions.appendChild(boutonEnvoi);

        formulaire.appendChild(duo1);
        formulaire.appendChild(champLangue);
        formulaire.appendChild(champ('nature', T.nature, nature));
        formulaire.appendChild(champ('message', T.correction, message));
        formulaire.appendChild(duo2);
        formulaire.appendChild(piege);
        formulaire.appendChild(fine);
        formulaire.appendChild(actions);

        formulaire.addEventListener('submit', envoyer);
        fond.addEventListener('click', function (e) { if (e.target === fond) masquer(); });

        boite.appendChild(fermer);
        boite.appendChild(titre);
        boite.appendChild(appel);
        boite.appendChild(formulaire);
        // L'etat reste HORS du formulaire : apres un envoi reussi on masque les
        // champs, et le message de confirmation doit rester visible.
        boite.appendChild(etat);
        fond.appendChild(boite);
        document.body.appendChild(fond);

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && fond && !fond.hidden) masquer();
        });

        // Remplissage du contexte au moment de l'ouverture (et non a la creation).
        fond._page = page;
        fond._section = section;
        fond._message = message;
        fond._nature = nature;
        fond._nom = nom;
        fond._email = email;
        fond._piege = champPiege;
    }

    function afficherEtat(texte, classe) {
        etat.textContent = texte;
        etat.className = 'godji-etat' + (classe ? ' ' + classe : '');
    }

    function ouvrir() {
        if (!fond) construire();
        dernierFocus = document.activeElement;
        fond._page.value = nomPage();
        fond._section.value = sectionCourante();
        fond._message.value = '';
        fond._nom.value = '';
        fond._email.value = '';
        fond._piege.value = '';
        formulaire.hidden = false;
        boite.classList.remove('envoye');
        afficherEtat('', '');
        boutonEnvoi.disabled = false;
        boutonEnvoi.textContent = T.envoyer;
        fond.hidden = false;
        document.documentElement.style.overflow = 'hidden';
        setTimeout(function () { fond._message.focus(); }, 30);
    }

    function masquer() {
        if (!fond) return;
        fond.hidden = true;
        document.documentElement.style.overflow = '';
        if (dernierFocus && dernierFocus.focus) dernierFocus.focus();
    }

    function envoyer(evenement) {
        evenement.preventDefault();
        var texte = fond._message.value.trim();
        var adresse = fond._email.value.trim();
        if (texte.length < 3) { afficherEtat(T.vide, 'erreur'); fond._message.focus(); return; }
        if (adresse && !/^[^@\s]+@[^@\s.]+\.[^@\s]+$/.test(adresse)) {
            afficherEtat(T.emailInvalide, 'erreur'); fond._email.focus(); return;
        }

        var donnees = new URLSearchParams();
        donnees.set('page', fond._page.value.trim());
        donnees.set('section', fond._section.value.trim());
        donnees.set('nature', fond._nature.value);
        donnees.set('message', texte);
        donnees.set('nom', fond._nom.value.trim());
        donnees.set('email', adresse);
        donnees.set('langue', LANGUE);
        donnees.set('site_web', fond._piege.value);

        boutonEnvoi.disabled = true;
        boutonEnvoi.textContent = T.envoi;
        afficherEtat(T.envoi, 'attente');

        fetch(SERVICE, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
                       'Accept': 'application/json',
                       'X-Requested-With': 'fetch' },
            body: donnees.toString()
        }).then(function (reponse) {
            return reponse.json().catch(function () { return { ok: false }; })
                .then(function (charge) { return { code: reponse.status, charge: charge }; });
        }).then(function (res) {
            if (res.code === 200 && res.charge && res.charge.ok) {
                formulaire.hidden = true;
                boite.classList.add('envoye');
                afficherEtat(T.ok, 'ok');
                return;
            }
            boutonEnvoi.disabled = false;
            boutonEnvoi.textContent = T.envoyer;
            afficherEtat((res.charge && res.charge.message) || T.panne, 'erreur');
        }).catch(function () {
            // Blocage cote navigateur (PNA quand le visiteur a Tailscale installe,
            // ou reseau coupe) : le fetch ne part pas. On repart en envoi NATIF,
            // une navigation n'etant pas soumise a cette restriction, et le
            // visiteur arrive sur la page de confirmation du service.
            // Meme parade que abonnement.js.
            envoyerNativement();
        });
    }

    // Repli : soumission native du formulaire (le service repond par sa page HTML).
    function envoyerNativement() {
        afficherEtat(T.envoi, 'attente');
        boutonEnvoi.disabled = true;
        try {
            HTMLFormElement.prototype.submit.call(formulaire);
        } catch (err) {
            boutonEnvoi.disabled = false;
            boutonEnvoi.textContent = T.envoyer;
            afficherEtat(T.panne, 'erreur');
        }
    }

    /* --- Branchement des liens [data-godji] ------------------------------ */
    function brancher() {
        var liens = document.querySelectorAll('[data-godji]');
        for (var i = 0; i < liens.length; i++) {
            liens[i].addEventListener('click', function (e) {
                e.preventDefault();
                ouvrir();
            });
        }
        if (/[?&]godji=1/.test(location.search)) ouvrir();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', brancher);
    } else {
        brancher();
    }
})();
