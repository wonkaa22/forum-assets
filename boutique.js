/* ===== BOUTIQUE · ASTRA LUNA =====
   Hébergé en externe, chargé dans les sujets par un petit module JavaScript.
   Lit les articles écrits dans le message (<div class="bq">) et construit :
   la barre de filtres, la vitrine, le panier et le bon de commande à copier.

   RÉGLAGES : les listes ci-dessous. Le premier mot de chaque ligne est la classe
   à écrire sur l'article (en minuscules, sans accent). */
(function(){
  var CATEGORIES = [
    ['consommables', 'Consommables', 'ph-flask'],
    ['equipement', 'Équipement', 'ph-backpack'],
    ['documents', 'Documents', 'ph-scroll'],
    ['divers', 'Divers', 'ph-sparkle']
  ];
  var UTILISATIONS = [
    ['unique', 'Unique', 'ph-number-circle-one', 'Utilisation unique'],
    ['illimitee', 'Illimitée', 'ph-infinity', 'Utilisation illimitée']
  ];
  /* [code, texte affiché, prix minimum, prix maximum] */
  var PRIX = [
    ['moins20', 'Moins de 20', 0, 20],
    ['21-50', '21 à 50', 21, 50],
    ['51-100', '51 à 100', 51, 100],
    ['101-200', '101 à 200', 101, 200],
    ['plus200', 'Plus de 200', 201, 1e9]
  ];
  var MONNAIE = 'steloj';

  /* ---------- Petits outils ---------- */
  function el(tag, cls, texte){ var e = document.createElement(tag); if (cls) { e.className = cls; } if (texte !== undefined) { e.textContent = texte; } return e; }
  function icone(cls){ return el('i', cls); }
  function nombre(n){ return n.toLocaleString('fr-FR'); }
  function esc(s){ return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function chercher(liste, e){ for (var i = 0; i < liste.length; i++) { if (e.classList.contains(liste[i][0])) { return liste[i]; } } return null; }
  function basculer(liste, v){ var k = liste.indexOf(v); if (k === -1) { liste.push(v); } else { liste.splice(k, 1); } }
  /* Enfant direct d'un article, quelle que soit la balise que Forumactif a gardée (b ou strong, i ou em) */
  function enfant(a, balises){
    for (var i = 0; i < a.children.length; i++) { if (balises.indexOf(a.children[i].tagName) !== -1) { return a.children[i]; } }
    return null;
  }
  function enfants(a, balise){
    return Array.prototype.filter.call(a.children, function(c){ return c.tagName === balise; });
  }
  function copier(texte, bouton){
    function ok(){ bouton.textContent = 'Copié !'; bouton.classList.add('bq-ok'); setTimeout(function(){ bouton.textContent = 'Copier le code'; bouton.classList.remove('bq-ok'); }, 1500); }
    function secours(){
      var z = document.createElement('textarea'); z.value = texte; z.style.position = 'fixed'; z.style.opacity = '0';
      document.body.appendChild(z); z.select();
      try { document.execCommand('copy'); ok(); } catch(e) { bouton.textContent = 'Ctrl+C'; }
      z.remove();
    }
    try { if (navigator.clipboard) { navigator.clipboard.writeText(texte).then(ok, secours); } else { secours(); } } catch(e) { secours(); }
  }
  function selecteur(valeur, change){
    var boite = el('div', 'bq-qte'), moins = el('button'), champ = el('input'), plus = el('button');
    moins.type = plus.type = 'button';
    moins.title = 'Moins'; plus.title = 'Plus';
    moins.appendChild(icone('ph-bold ph-minus')); plus.appendChild(icone('ph-bold ph-plus'));
    champ.type = 'text'; champ.inputMode = 'numeric'; champ.value = valeur;
    function regler(v){ v = parseInt(v, 10) || 1; if (v < 1) { v = 1; } if (v > 99) { v = 99; } champ.value = v; if (change) { change(v); } }
    moins.onclick = function(){ regler(+champ.value - 1); };
    plus.onclick = function(){ regler(+champ.value + 1); };
    champ.onchange = function(){ regler(champ.value); };
    boite.appendChild(moins); boite.appendChild(champ); boite.appendChild(plus);
    boite.valeur = function(){ return parseInt(champ.value, 10) || 1; };
    return boite;
  }

  /* ---------- Bannière : image ronde de secours si le lien n'est pas encore mis ---------- */
  function preparerBanniere(boutique){
    var rond = boutique.querySelector('.bq-rond');
    if (!rond || rond.querySelector('.bq-rond-vide')) { return; }
    var img = rond.querySelector('img');
    if (!img || !/^https?:/.test(img.getAttribute('src') || '')) {
      var vide = el('div', 'bq-rond-vide'); vide.appendChild(icone('ph-fill ph-shopping-bag-open'));
      rond.innerHTML = ''; rond.appendChild(vide);
    }
  }

  /* ---------- Une boutique ---------- */
  function preparer(bq){
    if (bq.classList.contains('bq-pret')) { return; }
    bq.classList.add('bq-pret');

    /* 1. Lire les articles écrits dans le message */
    var articles = Array.prototype.map.call(bq.querySelectorAll('.bq-article'), function(a, i){
      var img = a.querySelector('img'), b = enfant(a, ['B', 'STRONG']), p = enfant(a, ['I', 'EM']), d = enfant(a, ['SPAN']);
      return {
        ordre: i,
        cat: chercher(CATEGORIES, a) || CATEGORIES[CATEGORIES.length - 1],
        usage: chercher(UTILISATIONS, a),
        src: img ? (img.getAttribute('src') || '') : '',
        nom: b ? b.textContent.trim() : 'Article',
        prix: p ? (parseInt(p.textContent.replace(/\D/g, ''), 10) || 0) : 0,
        desc: d ? d.textContent.trim() : '',
        details: enfants(a, 'SMALL').map(function(s){ return s.textContent.trim(); }).filter(function(t){ return t; })
      };
    });
    bq.innerHTML = '';
    var choix = { cat: [], prix: [], usage: [] }, panier = [], puces = [];

    /* 2. Barre de filtres */
    var filtres = el('div', 'bq-filtres');
    function rang(titre, liste, cle, avecIcone, compte){
      var r = el('div', 'bq-rang');
      r.appendChild(el('span', '', titre));
      liste.forEach(function(o){
        var b = el('button', 'bq-puce'); b.type = 'button';
        if (avecIcone) { b.appendChild(icone('ph-fill ' + o[2])); }
        b.appendChild(document.createTextNode(o[1]));
        b.appendChild(el('small', '', compte(o)));
        b.onclick = function(){ basculer(choix[cle], o[0]); b.classList.toggle('on', choix[cle].indexOf(o[0]) !== -1); filtrer(); };
        puces.push(b); r.appendChild(b);
      });
      filtres.appendChild(r);
    }
    rang('Catégories', CATEGORIES, 'cat', true, function(o){ return articles.filter(function(a){ return a.cat === o; }).length; });
    rang('Prix', PRIX, 'prix', false, function(o){ return articles.filter(function(a){ return a.prix >= o[2] && a.prix <= o[3]; }).length; });
    rang('Utilisations', UTILISATIONS, 'usage', true, function(o){ return articles.filter(function(a){ return a.usage === o; }).length; });
    var r4 = el('div', 'bq-rang'), rech = el('div', 'bq-recherche'), champRech = el('input'), tri = el('select', 'bq-tri'), raz = el('button', 'bq-raz', 'Tout effacer');
    champRech.type = 'text'; champRech.placeholder = 'Un article, un mot…';
    rech.appendChild(icone('ph-bold ph-magnifying-glass')); rech.appendChild(champRech);
    [['', 'Ordre de la boutique'], ['prix', 'Prix croissant'], ['-prix', 'Prix décroissant'], ['nom', 'Nom (A → Z)']].forEach(function(t){ var o = el('option', '', t[1]); o.value = t[0]; tri.appendChild(o); });
    raz.type = 'button';
    r4.appendChild(el('span', '', 'Chercher')); r4.appendChild(rech); r4.appendChild(tri); r4.appendChild(raz);
    filtres.appendChild(r4);
    champRech.oninput = function(){ filtrer(); };
    tri.onchange = function(){ filtrer(); };
    raz.onclick = function(){
      choix.cat.length = 0; choix.prix.length = 0; choix.usage.length = 0; champRech.value = '';
      puces.forEach(function(b){ b.classList.remove('on'); });
      filtrer();
    };

    /* 3. Vitrine */
    var main = el('div', 'bq-main'), titre = el('div', 'bq-titre', 'Articles'), compteur = el('small');
    titre.appendChild(compteur);
    var vitrine = el('div', 'bq-vitrine'), rien = el('div', 'bq-rien', 'Aucun article ne correspond à votre recherche.');
    main.appendChild(titre); main.appendChild(vitrine);
    articles.forEach(function(a){
      var c = el('div', 'bq-carte'), haut = el('div', 'bq-chaut'), cadre = el('div', 'bq-img'), nom = el('div', 'bq-nom'), cat = el('span', 'bq-cat');
      if (/^https?:/.test(a.src)) { var im = el('img'); im.src = a.src; im.alt = ''; cadre.appendChild(im); }
      else { var v = el('div', 'bq-vide'); v.appendChild(icone('ph-fill ' + a.cat[2])); cadre.appendChild(v); }
      cat.appendChild(icone('ph-fill ' + a.cat[2])); cat.appendChild(document.createTextNode(a.cat[1]));
      nom.appendChild(cat); nom.appendChild(el('b', '', a.nom));
      haut.appendChild(cadre); haut.appendChild(nom); c.appendChild(haut);
      if (a.usage || a.details.length) {
        var tags = el('div', 'bq-tags');
        if (a.usage) { var u = el('span'); u.appendChild(icone('ph-fill ' + a.usage[2])); u.appendChild(document.createTextNode(a.usage[3])); tags.appendChild(u); }
        a.details.forEach(function(t){ var s = el('span'); s.appendChild(icone('ph-fill ph-info')); s.appendChild(document.createTextNode(t)); tags.appendChild(s); });
        c.appendChild(tags);
      }
      if (a.desc) { c.appendChild(el('div', 'bq-desc', a.desc)); }
      var bas = el('div', 'bq-cbas'), prix = el('div', 'bq-prix'), qte = selecteur(1);
      prix.appendChild(el('strong', '', nombre(a.prix))); prix.appendChild(el('small', '', MONNAIE));
      bas.appendChild(prix); bas.appendChild(qte); c.appendChild(bas);
      var aj = el('button', 'bq-ajouter'); aj.type = 'button';
      aj.appendChild(icone('ph-fill ph-basket')); aj.appendChild(el('span', '', 'Ajouter'));
      aj.onclick = function(){
        ajouter(a, qte.valeur());
        aj.classList.add('bq-ok'); aj.lastChild.textContent = 'Ajouté !';
        setTimeout(function(){ aj.classList.remove('bq-ok'); aj.lastChild.textContent = 'Ajouter'; }, 1200);
      };
      c.appendChild(aj);
      a.carte = c;
    });
    function filtrer(){
      var q = champRech.value.trim().toLowerCase(), n = 0, ordre = articles.slice();
      if (tri.value === 'prix') { ordre.sort(function(x, y){ return x.prix - y.prix || x.ordre - y.ordre; }); }
      else if (tri.value === '-prix') { ordre.sort(function(x, y){ return y.prix - x.prix || x.ordre - y.ordre; }); }
      else if (tri.value === 'nom') { ordre.sort(function(x, y){ return x.nom.localeCompare(y.nom, 'fr', { sensitivity: 'base' }); }); }
      else { ordre.sort(function(x, y){ return x.ordre - y.ordre; }); }
      ordre.forEach(function(a){
        var ok = (!choix.cat.length || choix.cat.indexOf(a.cat[0]) !== -1)
          && (!choix.prix.length || PRIX.some(function(p){ return choix.prix.indexOf(p[0]) !== -1 && a.prix >= p[2] && a.prix <= p[3]; }))
          && (!choix.usage.length || (a.usage && choix.usage.indexOf(a.usage[0]) !== -1))
          && (!q || (a.nom + ' ' + a.desc + ' ' + a.cat[1] + ' ' + a.details.join(' ')).toLowerCase().indexOf(q) !== -1);
        a.carte.classList.toggle('bq-cache', !ok);
        if (ok) { n++; }
        vitrine.appendChild(a.carte);
      });
      if (!n) { vitrine.appendChild(rien); } else if (rien.parentNode) { rien.parentNode.removeChild(rien); }
      compteur.textContent = n + (n > 1 ? ' articles' : ' article');
    }

    /* 4. Panier */
    var boite = el('div', 'bq-panier bq-panier-vide'), ptete = el('div', 'bq-ptete'), nbArt = el('span');
    ptete.appendChild(icone('ph-fill ph-basket')); ptete.appendChild(el('b', '', 'Mon panier')); ptete.appendChild(nbArt);
    var lignes = el('div', 'bq-lignes'), pied = el('div', 'bq-ppied'), note = el('textarea', 'bq-note');
    note.placeholder = 'Une précision pour le staff ? (facultatif)';
    var total = el('div', 'bq-total'), somme = el('strong', '', '0');
    total.appendChild(el('b', '', 'Total')); total.appendChild(somme); total.appendChild(el('small', '', MONNAIE));
    var generer = el('button', 'bq-generer'), vider = el('button', 'bq-vider', 'Vider le panier');
    generer.type = vider.type = 'button';
    generer.appendChild(icone('ph-fill ph-receipt')); generer.appendChild(document.createTextNode('Obtenir mon bon'));
    pied.appendChild(total); pied.appendChild(note); pied.appendChild(generer); pied.appendChild(vider);
    boite.appendChild(ptete); boite.appendChild(lignes); boite.appendChild(pied);

    function ajouter(a, q){
      var l = null;
      panier.forEach(function(x){ if (x.a === a) { l = x; } });
      if (l) { l.q = Math.min(99, l.q + q); } else { panier.push({ a: a, q: q }); }
      afficher();
    }
    function afficher(){
      var t = 0, n = 0;
      lignes.innerHTML = '';
      if (!panier.length) {
        var v = el('div', 'bq-pvide'); v.appendChild(icone('ph-fill ph-basket')); v.appendChild(document.createTextNode('Votre panier est vide.'));
        lignes.appendChild(v);
      }
      panier.forEach(function(l, i){
        var ligne = el('div', 'bq-ligne'), info = el('div');
        info.appendChild(el('b', '', l.a.nom)); info.appendChild(el('small', '', nombre(l.a.prix) + ' ' + MONNAIE + ' l\'unité'));
        var ret = el('button', 'bq-retirer'); ret.type = 'button'; ret.title = 'Retirer'; ret.appendChild(icone('ph-bold ph-x'));
        ret.onclick = function(){ panier.splice(i, 1); afficher(); };
        ligne.appendChild(info);
        ligne.appendChild(el('strong', '', nombre(l.a.prix * l.q)));
        ligne.appendChild(selecteur(l.q, function(v){ l.q = v; afficher(); }));
        ligne.appendChild(ret);
        lignes.appendChild(ligne);
        t += l.a.prix * l.q; n += l.q;
      });
      somme.textContent = nombre(t);
      nbArt.textContent = n + (n > 1 ? ' articles' : ' article');
      boite.classList.toggle('bq-panier-vide', !panier.length);
      bon.classList.remove('bq-on');
    }
    vider.onclick = function(){ panier.length = 0; afficher(); };

    /* 5. Bon de commande : le joueur le copie et le poste lui-même en réponse */
    var bon = el('div', 'bq-bon'), btitre = el('div', 'bq-titre', 'Mon bon de commande');
    var gauche = el('div'), etapes = el('div', 'bq-etapes'), apercu = el('div');
    [['1', 'Copiez le code avec le bouton ci-contre.'],
     ['2', 'Répondez à ce sujet et collez-le dans votre message.'],
     ['3', 'Le staff validera votre commande et retirera les ' + MONNAIE + '.']].forEach(function(e){
      var d = el('div'); d.appendChild(el('b', '', e[0])); d.appendChild(document.createTextNode(e[1])); etapes.appendChild(d);
    });
    gauche.appendChild(etapes); gauche.appendChild(apercu);
    var zoneCode = el('div', 'bq-code'), champCode = el('textarea'), btnCopier = el('button', 'bq-copier', 'Copier le code');
    champCode.readOnly = true; btnCopier.type = 'button';
    btnCopier.onclick = function(){ copier(champCode.value, btnCopier); };
    zoneCode.appendChild(champCode); zoneCode.appendChild(btnCopier);
    bon.appendChild(btitre); bon.appendChild(gauche); bon.appendChild(zoneCode);

    generer.onclick = function(){
      var t = 0, code = ['<div class="al-commande">', '<b>Bon de commande</b>'];
      panier.forEach(function(l){
        t += l.a.prix * l.q;
        code.push('<div><span>' + l.q + '</span>' + esc(l.a.nom) + '<i>' + nombre(l.a.prix * l.q) + '</i></div>');
      });
      code.push('<em><i>' + nombre(t) + '</i></em>');
      code.push('<small>' + esc(note.value.trim()) + '</small>');
      code.push('</div>');
      champCode.value = code.join('\n');
      apercu.innerHTML = code.join('');
      bon.classList.add('bq-on');
      bon.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };

    /* Le panier est rangé dans une colonne qui s'arrête au-dessus du bon de commande */
    var cote = el('div', 'bq-cote'); cote.appendChild(boite);
    bq.appendChild(filtres); bq.appendChild(main); bq.appendChild(cote); bq.appendChild(bon);
    filtrer(); afficher();
  }

  function demarrer(){
    /* Le staff garde la barre de boutons (modifier, supprimer) sur le message de la boutique */
    if (typeof _userdata !== 'undefined' && (+_userdata.user_level === 1 || +_userdata.user_level === 2)) {
      document.documentElement.classList.add('bq-staff');
    }
    Array.prototype.forEach.call(document.querySelectorAll('.bq-boutique'), preparerBanniere);
    Array.prototype.forEach.call(document.querySelectorAll('.bq'), preparer);
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', demarrer); }
  else { demarrer(); }
})();
