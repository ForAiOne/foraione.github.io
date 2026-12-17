/* ==========================================================================
   Demande de correction (« Goji ») - present sur les 10 pages du site.
   Cree par Tony et Goji, decembre 2026.

   Un seul fichier pour tout le site :
     - les liens/boutons marques [data-godji] ouvrent la conversation ;
     - sans JavaScript ils restent des liens vers l'avant-propos de l'accueil
       (index.html#mot-de-godji), donc la note reste atteignable ;
     - l'envoi part vers https://ubuntu.tail1ccb87.ts.net/api/correction
       (service abonnement/contact du VPS, point d'entree /correction).
   Rien n'est publie automatiquement : Tony recoit la demande, Goji applique.

   Tester sans publier : ouvrir une page avec ?godji=1 (la conversation s'ouvre seule).
   ========================================================================== */
(function () {
    'use strict';

    var SERVICE = 'https://ubuntu.tail1ccb87.ts.net/api/correction';
    var LANGUE = (document.documentElement.lang || 'fr').toLowerCase().indexOf('en') === 0 ? 'en' : 'fr';
    // Les pages anglaises vivent dans /en/ : un seul cran a remonter pour images/.
    var IMAGES = location.pathname.indexOf('/en/') !== -1 ? '../images/' : 'images/';

    var TEXTES = {
        fr: {
            titre: 'Signaler une correction',
            appel: "C'est la version de Tony, pas un document officiel. Une date fausse, un nom écorché, une photo au mauvais endroit ? Goji prend ta déposition.",
            salut: "Salut, c'est Goji 🤘 Alors, c'est quoi la boulette ?",
            natures: ['Une date', 'Un nom', 'Une photo', 'Une anecdote', 'Un lien', 'Autre chose'],
            valeurs: ['date', 'nom', 'photo', 'anecdote', 'lien', 'autre'],
            ou: "Où ça ? Je crois savoir — corrige si je me plante.",
            page: 'Page',
            section: 'Section (facultatif)',
            validerLieu: "C'est bien là",
            raconte: "Vas-y, raconte-moi ça.",
            correction: 'Ta correction',
            placeholder: "En deux mots ou en trois lignes…",
            suivant: 'Continuer',
            blaze: "Et ton blaze ? (facultatif, pour que Tony puisse te répondre)",
            nom: 'Prénom (facultatif)',
            email: 'Email (facultatif, pour te répondre)',
            anonyme: 'Anonyme',
            envoyer: 'Envoyer à Goji',
            envoi: 'Goji lit ta correction…',
            fine: "Rien n'est publié automatiquement, et on ne garde que ce que tu écris ici.",
            fermer: 'Fermer',
            vide: 'Écris au moins quelques mots, même trois.',
            emailInvalide: "Cette adresse email ne semble pas valide.",
            ok: "Bien reçu ! Tony est prévenu, moi je m'occupe du reste. 🤘",
            panne: "L'envoi a échoué. Réessaie dans un moment.",
            repere: 'Demande de correction'
        },
        en: {
            titre: 'Report a correction',
            appel: "This is Tony's version of the story, nothing official. A wrong date, a misspelled name, a photo in the wrong place? Goji takes your statement.",
            salut: "Hey, Goji here 🤘 So what's the slip-up?",
            natures: ['A date', 'A name', 'A photo', 'An anecdote', 'A link', 'Something else'],
            valeurs: ['date', 'nom', 'photo', 'anecdote', 'lien', 'autre'],
            ou: "Where? I think I know — fix me if I'm wrong.",
            page: 'Page',
            section: 'Section (optional)',
            validerLieu: "That's the spot",
            raconte: "Go on, tell me.",
            correction: 'Your correction',
            placeholder: "In two words or three lines…",
            suivant: 'Next',
            blaze: "And your name? (optional, so Tony can reply)",
            nom: 'First name (optional)',
            email: 'Email (optional, so we can reply)',
            anonyme: 'Anonymous',
            envoyer: 'Send to Goji',
            envoi: 'Goji is reading your correction…',
            fine: 'Nothing is published automatically, and we only keep what you type here.',
            fermer: 'Close',
            vide: 'Write at least a few words, even three.',
            emailInvalide: 'This email address does not look valid.',
            ok: "Got it! Tony's been told, I'll take care of the rest. 🤘",
            panne: 'Sending failed. Please try again shortly.',
            repere: 'Correction request'
        }
    };
    var T = TEXTES[LANGUE];

    var fond = null;          // la fenetre entiere
    var boite = null;         // la carte
    var fil = null;           // la conversation
    var formNatif = null;     // repli sans fetch (soumission native)
    var dernierFocus = null;
    var reponses = { nature: '', page: '', section: '', message: '', nom: '', email: '' };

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

    /* --- La conversation -------------------------------------------------- */
    function defiler() {
        if (fil) fil.scrollTop = fil.scrollHeight;
    }

    // Pose un texte dans une bulle en remplacant chaque 🤘 par le GIF de Goji.
    // Tout le reste passe par createTextNode : aucun HTML interprete.
    function poserTexte(cible, texte) {
        var morceaux = String(texte).split('🤘');
        for (var i = 0; i < morceaux.length; i++) {
            if (i > 0) {
                var picto = document.createElement('img');
                picto.className = 'godji-main godji-inline';
                picto.src = IMAGES + 'Goji.gif';
                picto.alt = '';
                picto.setAttribute('aria-hidden', 'true');
                cible.appendChild(picto);
            }
            if (morceaux[i]) cible.appendChild(document.createTextNode(morceaux[i]));
        }
    }

    function bulleGoji(texte, classe) {
        var rangee = document.createElement('div');
        rangee.className = 'godji-msg godji-msg-godji' + (classe ? ' ' + classe : '');
        var avatar = document.createElement('span');
        avatar.className = 'godji-avatar';
        avatar.setAttribute('aria-hidden', 'true');
        var avatarImg = document.createElement('img');
        avatarImg.src = IMAGES + 'Goji_wait.gif';
        avatarImg.alt = '';
        avatar.appendChild(avatarImg);
        var bulle = document.createElement('p');
        bulle.className = 'godji-bulle';
        poserTexte(bulle, texte);
        rangee.appendChild(avatar);
        rangee.appendChild(bulle);
        fil.appendChild(rangee);
        defiler();
        return rangee;
    }

    function bulleJoueur(texte) {
        var rangee = document.createElement('div');
        rangee.className = 'godji-msg godji-msg-joueur';
        var bulle = document.createElement('p');
        bulle.className = 'godji-bulle';
        bulle.textContent = texte;
        rangee.appendChild(bulle);
        fil.appendChild(rangee);
        defiler();
        return rangee;
    }

    function champ(etiquette, element) {
        var bloc = document.createElement('div');
        bloc.className = 'godji-champ';
        var label = document.createElement('label');
        label.setAttribute('for', element.id);
        label.textContent = etiquette;
        bloc.appendChild(label);
        bloc.appendChild(element);
        return bloc;
    }

    function zoneReponse(classe) {
        var bloc = document.createElement('form');
        bloc.className = 'godji-reponse' + (classe ? ' ' + classe : '');
        bloc.noValidate = true;
        fil.appendChild(bloc);
        defiler();
        return bloc;
    }

    function blocErreur(bloc, texte) {
        var deja = bloc.querySelector('.godji-erreur');
        if (deja) { deja.textContent = texte; return; }
        var p = document.createElement('p');
        p.className = 'godji-erreur';
        p.setAttribute('role', 'alert');
        p.textContent = texte;
        bloc.appendChild(p);
        defiler();
    }

    function montrerChoixNature() {
        var zone = document.createElement('div');
        zone.className = 'godji-choix';
        T.natures.forEach(function (libelle, i) {
            var bouton = document.createElement('button');
            bouton.type = 'button';
            bouton.className = 'godji-puce';
            bouton.textContent = libelle;
            bouton.addEventListener('click', function () {
                zone.remove();
                reponses.nature = T.valeurs[i];
                bulleJoueur(libelle);
                demanderLieu();
            });
            zone.appendChild(bouton);
        });
        fil.appendChild(zone);
        defiler();
        var premier = zone.querySelector('button');
        if (premier) premier.focus();
    }

    function demanderLieu() {
        setTimeout(function () {
            bulleGoji(T.ou);
            var bloc = zoneReponse('godji-lieu');

            var page = document.createElement('input');
            page.type = 'text';
            page.id = 'godji-lieu-page';
            page.value = nomPage();

            var section = document.createElement('input');
            section.type = 'text';
            section.id = 'godji-lieu-section';
            section.value = sectionCourante();

            var duo = document.createElement('div');
            duo.className = 'godji-duo';
            duo.appendChild(champ(T.page, page));
            duo.appendChild(champ(T.section, section));

            var bouton = document.createElement('button');
            bouton.type = 'submit';
            bouton.className = 'btn godji-envoyer';
            bouton.textContent = T.validerLieu;

            bloc.appendChild(duo);
            bloc.appendChild(bouton);
            page.focus();

            bloc.addEventListener('submit', function (e) {
                e.preventDefault();
                reponses.page = page.value.trim();
                reponses.section = section.value.trim();
                var resume = reponses.page + (reponses.section ? ' — ' + reponses.section : '');
                bloc.remove();
                bulleJoueur(resume);
                demanderRecit();
            });
        }, 260);
    }

    function demanderRecit() {
        setTimeout(function () {
            bulleGoji(T.raconte);
            var bloc = zoneReponse('godji-recit');

            var texte = document.createElement('textarea');
            texte.id = 'godji-recit-texte';
            texte.rows = 4;
            texte.placeholder = T.placeholder;

            var bouton = document.createElement('button');
            bouton.type = 'submit';
            bouton.className = 'btn godji-envoyer';
            bouton.textContent = T.suivant;

            bloc.appendChild(champ(T.correction, texte));
            bloc.appendChild(bouton);
            texte.focus();

            bloc.addEventListener('submit', function (e) {
                e.preventDefault();
                var valeur = texte.value.trim();
                if (valeur.length < 3) { blocErreur(bloc, T.vide); texte.focus(); return; }
                reponses.message = valeur;
                bloc.remove();
                bulleJoueur(valeur);
                demanderIdentite();
            });
            texte.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (bloc.requestSubmit) { bloc.requestSubmit(); }
                    else {
                        var evt = document.createEvent('Event');
                        evt.initEvent('submit', true, true);
                        bloc.dispatchEvent(evt);
                    }
                }
            });
        }, 260);
    }

    function demanderIdentite() {
        setTimeout(function () {
            bulleGoji(T.blaze);
            var bloc = zoneReponse('godji-identite');

            var nom = document.createElement('input');
            nom.type = 'text';
            nom.id = 'godji-identite-nom';
            nom.autocomplete = 'name';

            var email = document.createElement('input');
            email.type = 'email';
            email.id = 'godji-identite-email';
            email.autocomplete = 'email';

            var duo = document.createElement('div');
            duo.className = 'godji-duo';
            duo.appendChild(champ(T.nom, nom));
            duo.appendChild(champ(T.email, email));

            var bouton = document.createElement('button');
            bouton.type = 'submit';
            bouton.className = 'btn godji-envoyer';
            bouton.textContent = T.envoyer;

            bloc.appendChild(duo);
            bloc.appendChild(bouton);
            nom.focus();

            bloc.addEventListener('submit', function (e) {
                e.preventDefault();
                var adresse = email.value.trim();
                if (adresse && !/^[^@\s]+@[^@\s.]+\.[^@\s]+$/.test(adresse)) {
                    blocErreur(bloc, T.emailInvalide);
                    email.focus();
                    return;
                }
                reponses.nom = nom.value.trim();
                reponses.email = adresse;
                bloc.remove();
                bulleJoueur(reponses.nom || T.anonyme);
                envoyer();
            });
        }, 260);
    }

    /* --- L'envoi ---------------------------------------------------------- */
    function envoyer() {
        var attente = bulleGoji(T.envoi, 'attente');

        var donnees = new URLSearchParams();
        donnees.set('page', reponses.page);
        donnees.set('section', reponses.section);
        donnees.set('nature', reponses.nature);
        donnees.set('message', reponses.message);
        donnees.set('nom', reponses.nom);
        donnees.set('email', reponses.email);
        donnees.set('langue', LANGUE);
        donnees.set('site_web', '');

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
            var bulle = attente.querySelector('.godji-bulle');
            if (res.code === 200 && res.charge && res.charge.ok) {
                attente.className = 'godji-msg godji-msg-godji ok';
                bulle.textContent = T.ok;
                defiler();
                return;
            }
            attente.className = 'godji-msg godji-msg-godji erreur';
            bulle.textContent = (res.charge && res.charge.message) || T.panne;
            defiler();
        }).catch(function () {
            // Blocage cote navigateur (PNA quand le visiteur a Tailscale installe,
            // ou reseau coupe) : le fetch ne part pas. On repart en envoi NATIF,
            // une navigation n'etant pas soumise a cette restriction, et le
            // visiteur arrive sur la page de confirmation du service.
            // Meme parade que abonnement.js.
            envoyerNativement();
        });
    }

    // Repli : soumission native du formulaire cache (le service repond par sa page HTML).
    function envoyerNativement() {
        if (!formNatif) return;
        ['page', 'section', 'nature', 'message', 'nom', 'email'].forEach(function (nom) {
            var champNatif = formNatif.elements[nom];
            if (champNatif) champNatif.value = reponses[nom] || '';
        });
        formNatif.elements['langue'].value = LANGUE;
        formNatif.elements['site_web'].value = '';
        try {
            HTMLFormElement.prototype.submit.call(formNatif);
        } catch (err) { /* rien de plus a faire */ }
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

        fil = document.createElement('div');
        fil.className = 'godji-fil';
        fil.setAttribute('aria-live', 'polite');

        var fine = document.createElement('p');
        fine.className = 'godji-fine';
        fine.textContent = T.fine;

        // Repli sans fetch : formulaire natif cache, rempli au moment de l'envoi.
        formNatif = document.createElement('form');
        formNatif.hidden = true;
        formNatif.action = SERVICE;
        formNatif.method = 'post';
        ['page', 'section', 'nature', 'message', 'nom', 'email', 'langue', 'site_web'].forEach(function (nom) {
            var champNatif = document.createElement('input');
            champNatif.type = 'hidden';
            champNatif.name = nom;
            formNatif.appendChild(champNatif);
        });

        fond.addEventListener('click', function (e) { if (e.target === fond) masquer(); });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && fond && !fond.hidden) masquer();
        });

        boite.appendChild(fermer);
        boite.appendChild(titre);
        boite.appendChild(appel);
        boite.appendChild(fil);
        boite.appendChild(fine);
        boite.appendChild(formNatif);
        fond.appendChild(boite);
        document.body.appendChild(fond);
    }

    function ouvrir() {
        if (!fond) construire();
        dernierFocus = document.activeElement;
        fil.innerHTML = '';
        reponses = { nature: '', page: nomPage(), section: '', message: '', nom: '', email: '' };
        fond.hidden = false;
        document.documentElement.style.overflow = 'hidden';
        bulleGoji(T.salut);
        montrerChoixNature();
    }

    function masquer() {
        if (!fond) return;
        fond.hidden = true;
        document.documentElement.style.overflow = '';
        if (dernierFocus && dernierFocus.focus) dernierFocus.focus();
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
