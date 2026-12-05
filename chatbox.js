/* ===== CHATBOX · ASTRA LUNA =====
   Hébergé sur GitHub Pages. Chargé :
   - sur le forum, par le module JavaScript « Chatbox » (sur toutes les pages) : petite version ;
   - dans la page plein écran de la chatbox : grande version.

   La chatbox est une page à part, affichée dans un cadre (iframe). Ce script :
   - lui donne le thème du forum (clair / sombre), et la suit quand il change ;
   - ajoute le bouton lune / soleil dans son en-tête ;
   - ajoute un texte d'aide dans la zone d'écriture et retire les crochets autour de l'heure ;
   - remplace la fenêtre de choix de couleur par une palette ;
   - fait ouvrir la page plein écran par le titre « Chatbox » et par les liens du forum vers /chatbox.

   RÉGLAGE : l'adresse de la page plein écran (à remplir une fois la page créée). */
(function(){
  var PAGE_GRANDE = '/h8-chatbox'; /* adresse de la page plein écran */
  var CLE = 'theme';              /* nom sous lequel le design range le thème */
  var AIDE = 'Écrire un message…';

  /* ---------- Le thème ---------- */
  function grande(){ return !!document.getElementById('al-cb-grande'); }
  function themeRange(){
    try { var v = localStorage.getItem(CLE) || ''; return v.indexOf('dark') !== -1 ? 'dark' : 'light'; } catch(e) { return 'light'; }
  }
  /* Sur le forum, le design a déjà posé le thème sur la page ; sur la page plein écran, on lit le thème rangé */
  function lireTheme(){
    var html = document.documentElement.getAttribute('data-theme');
    if (!grande() && (html === 'dark' || html === 'light')) { return html; }
    return themeRange();
  }
  /* Enregistre le thème en gardant la forme que le design utilise déjà */
  function ecrireTheme(t){
    try {
      var v = localStorage.getItem(CLE);
      if (v && /dark|light/.test(v)) { v = v.replace(/dark|light/, t); } else { v = t; }
      localStorage.setItem(CLE, v);
    } catch(e) {}
  }
  function changerTheme(t){
    ecrireTheme(t);
    document.documentElement.setAttribute('data-theme', t);
    appliquerPartout();
  }

  /* ---------- Préparer une chatbox (le document affiché dans le cadre) ---------- */
  function preparer(cadre){
    var d;
    try { d = cadre.contentDocument; } catch(e) { return; }
    if (!d || !d.body || !d.body.classList.contains('chatbox')) { return; }
    d.documentElement.setAttribute('data-theme', lireTheme());

    var tete = d.getElementById('chatbox_header');
    if (tete && !tete.querySelector('.al-cb-theme')) {
      var b = d.createElement('button');
      b.type = 'button'; b.className = 'al-cb-theme'; b.title = 'Changer de thème';
      b.onclick = function(){ changerTheme(lireTheme() === 'dark' ? 'light' : 'dark'); };
      tete.appendChild(b);
    }
    var champ = d.getElementById('message');
    if (champ && !champ.placeholder) { champ.placeholder = AIDE; }
    var titre = d.querySelector('.chat-title');
    if (titre && PAGE_GRANDE) { titre.href = PAGE_GRANDE; titre.target = '_blank'; }

    palette(d);

    /* L'heure : « [19:03:00] » devient « 19:03 » */
    var fil = d.getElementById('chatbox');
    function heures(){
      Array.prototype.forEach.call(fil.querySelectorAll('.date-and-time'), function(s){
        var t = s.textContent;
        if (t.charAt(0) === '[') { s.textContent = t.replace(/^\[|\]$/g, '').replace(/^(\d+:\d+):\d+$/, '$1'); }
      });
    }
    if (fil && !fil.alSuivi) {
      fil.alSuivi = true;
      heures();
      new MutationObserver(heures).observe(fil, { childList: true });
    }
  }

  /* ---------- Couleur du texte : notre palette remplace la fenêtre de Forumactif ---------- */
  /* [couleur, nom affiché au survol]. La première est la couleur par défaut (elle suit le thème). */
  var COULEURS = [
    ['#3a3a3a', 'Par défaut'],
    ['#E8836B', 'Venintoj'], ['#C8648F', 'Ankritoj'], ['#D99A2B', 'Naskitoj'], ['#3FA796', 'Viranoj'],
    ['#D95C5C', 'Rouge'], ['#E8304A', 'Rouge vif'], ['#B5835A', 'Brun'], ['#96ad50', 'Vert mousse'],
    ['#56B37F', 'Vert'], ['#4A9FD8', 'Bleu ciel'], ['#5C8FCB', 'Bleu'], ['#8C7BB5', 'Lavande'],
    ['#7d30ad', 'Violet'], ['#8A8A8A', 'Gris']
  ];
  function palette(d){
    var bouton = d.getElementById('divcolor'), champ = d.getElementById('scolor'), pied = d.getElementById('chatbox_footer');
    if (!bouton || !champ || !pied || d.alPalette) { return; }
    d.alPalette = true;
    var boite = d.createElement('div'); boite.className = 'al-cb-palette';
    var titre = d.createElement('b'); titre.textContent = 'Couleur du texte'; boite.appendChild(titre);
    var grille = d.createElement('div'); boite.appendChild(grille);
    function choisir(c){
      champ.value = c;
      var apercu = d.getElementById('divcolor-preview'); if (apercu) { apercu.style.backgroundColor = c; }
      var m = d.getElementById('message'); if (m) { m.style.color = c; }
      /* Forumactif relit ce cookie à chaque rafraîchissement */
      d.cookie = 'CB_color=' + c + '; path=/; max-age=31536000';
      Array.prototype.forEach.call(grille.children, function(x){ x.classList.toggle('on', x.dataset.c.toLowerCase() === c.toLowerCase()); });
      boite.classList.remove('ouverte');
      if (m) { m.focus(); }
    }
    COULEURS.forEach(function(c){
      var p = d.createElement('button'); p.type = 'button'; p.title = c[1]; p.dataset.c = c[0];
      p.style.setProperty('--c', c[0]);
      if (c === COULEURS[0]) { p.className = 'al-defaut'; }
      p.onclick = function(){ choisir(c[0]); };
      grille.appendChild(p);
    });
    /* « Autre » : le sélecteur de couleur du navigateur */
    var autre = d.createElement('label'); autre.className = 'al-autre'; autre.title = 'Autre couleur';
    var libre = d.createElement('input'); libre.type = 'color'; libre.value = /^#[0-9a-f]{6}$/i.test(champ.value) ? champ.value : '#3a3a3a';
    libre.onchange = function(){ choisir(libre.value); };
    autre.appendChild(libre); autre.appendChild(d.createTextNode('Autre…'));
    boite.appendChild(autre);
    pied.appendChild(boite);
    /* On passe avant Forumactif : son clic ouvrirait la fenêtre */
    d.addEventListener('click', function(e){
      var cible = e.target;
      if (cible.closest && cible.closest('#divcolor')) {
        e.stopPropagation(); e.preventDefault();
        Array.prototype.forEach.call(grille.children, function(x){ x.classList.toggle('on', x.dataset.c.toLowerCase() === (champ.value || '').toLowerCase()); });
        boite.classList.toggle('ouverte');
      } else if (!(cible.closest && cible.closest('.al-cb-palette'))) {
        boite.classList.remove('ouverte');
      }
    }, true);
    d.addEventListener('keydown', function(e){ if (e.key === 'Escape') { boite.classList.remove('ouverte'); } });
  }

  /* Les liens du forum vers l'ancienne page « /chatbox » ouvrent la page plein écran */
  function liens(){
    if (!PAGE_GRANDE) { return; }
    Array.prototype.forEach.call(document.querySelectorAll('a[href]'), function(a){
      var h = a.getAttribute('href');
      if (/^(https?:\/\/[^\/]+)?\/chatbox\/?(index\.(forum|php))?(\?.*)?$/.test(h) && !/archives/.test(h)) { a.setAttribute('href', PAGE_GRANDE); }
    });
  }

  var cadres = [];
  function appliquerPartout(){ cadres.forEach(preparer); }
  function chercherCadres(){
    Array.prototype.forEach.call(document.querySelectorAll('iframe'), function(f){
      if (f.alCb || !/chatbox/i.test((f.getAttribute('src') || '') + ' ' + (f.name || '') + ' ' + (f.id || ''))) { return; }
      f.alCb = true; cadres.push(f);
      f.addEventListener('load', function(){ preparer(f); });
      preparer(f);
    });
  }

  /* ---------- Démarrage ---------- */
  function demarrer(){
    /* Page plein écran : elle n'a pas le design, on lui donne le thème nous-mêmes */
    if (grande()) { document.documentElement.setAttribute('data-theme', lireTheme()); }
    liens();
    chercherCadres();
    setInterval(function(){ chercherCadres(); liens(); }, 1000);
    /* Le thème change sur le forum (bouton soleil / lune du design) */
    new MutationObserver(appliquerPartout).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    /* Le thème change dans un autre onglet */
    window.addEventListener('storage', function(e){
      if (e.key === CLE && grande()) { document.documentElement.setAttribute('data-theme', lireTheme()); }
      appliquerPartout();
    });
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', demarrer); }
  else { demarrer(); }
})();
