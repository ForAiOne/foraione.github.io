/* ==========================================================================
   Lecteur audio de la Discographie (index.html / en/index.html).

   Une ligne de morceau marquee `data-mp3="A1_Little_Shit.mp3"` devient un
   bouton de lecture : clic (ou Entree/Espace) = lecture, re-clic = pause.
   Un seul <audio> partage, un seul ecouteur delegue sur document : ajouter un
   morceau plus tard = poser l'attribut data-mp3 sur sa ligne, rien a recabler.
   Le champ ne contient que le NOM du fichier ; le dossier mp3/ est ajoute ici
   (../mp3/ depuis les pages anglaises, qui vivent dans /en/).
   Les fichiers sont ceux du jukebox (studio.html) : aucun doublon.
   ========================================================================== */
(function () {
    'use strict';

    var PREFIXE = location.pathname.indexOf('/en/') !== -1 ? '../mp3/' : 'mp3/';
    var audio = new Audio();
    audio.preload = 'none';

    var ligneActive = null;

    function icone(ligne) {
        return ligne.querySelector('.play-icon');
    }

    function majIcone(ligne, enPause) {
        var ic = icone(ligne);
        if (!ic) return;
        ic.classList.toggle('fa-pause', enPause);
        ic.classList.toggle('fa-play', !enPause);
    }

    function arreter() {
        if (ligneActive) {
            ligneActive.classList.remove('en-lecture');
            majIcone(ligneActive, false);
            ligneActive = null;
        }
    }

    function jouer(ligne) {
        arreter();
        ligneActive = ligne;
        ligne.classList.add('en-lecture');
        majIcone(ligne, true);
        audio.src = PREFIXE + ligne.getAttribute('data-mp3');
        var p = audio.play();
        if (p && p.catch) {
            p.catch(function () {
                // lecture refusee (politique du navigateur, fichier absent) : on remet l'etat propre
                if (ligneActive === ligne) arreter();
            });
        }
    }

    function basculer(ligne) {
        if (ligneActive === ligne) {
            if (audio.paused) {
                majIcone(ligne, true);
                var p = audio.play();
                if (p && p.catch) {
                    p.catch(function () {
                        if (ligneActive === ligne) arreter();
                    });
                }
            } else {
                audio.pause();
                majIcone(ligne, false);
            }
            return;
        }
        jouer(ligne);
    }

    function ligneDepuis(evenement) {
        var cible = evenement.target;
        if (!cible || !cible.closest) return null;
        return cible.closest('.track[data-mp3]');
    }

    document.addEventListener('click', function (e) {
        var ligne = ligneDepuis(e);
        if (ligne) basculer(ligne);
    });

    document.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var ligne = ligneDepuis(e);
        if (!ligne) return;
        e.preventDefault();
        basculer(ligne);
    });

    // Fin de morceau : la ligne redevient une simple ligne
    audio.addEventListener('ended', arreter);

    // Les lignes jouables se presentent comme des boutons (clavier + lecteur d'ecran)
    function preparerLignes() {
        var lignes = document.querySelectorAll('.track[data-mp3]');
        for (var i = 0; i < lignes.length; i++) {
            lignes[i].setAttribute('role', 'button');
            lignes[i].setAttribute('tabindex', '0');
        }
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', preparerLignes);
    } else {
        preparerLignes();
    }
})();
