/* Toutalis — site toutalis.fr : menu du téléphone et formulaire de demande de devis.
   Le formulaire passe par le service existant du site BlueWavea (action « site-contact ») : la demande arrive par e-mail,
   avec un objet qui commence par « Toutalis — ». Le site ne touche jamais directement à la base ni à la messagerie. */
(function () {
  var b = document.querySelector('.burger'), m = document.getElementById('menu');
  if (b && m) b.addEventListener('click', function () { var o = m.classList.toggle('ouvert'); b.setAttribute('aria-expanded', o ? 'true' : 'false'); b.textContent = o ? '✕' : '☰'; });

  /* fonds en photo (haut et bas de page) : la photo s'affiche dès qu'elle est déposée dans img/, sinon fond aux couleurs */
  [].forEach.call(document.querySelectorAll('.fond[data-img]'), function (el) {
    var im = new Image(); im.onload = function () { el.style.backgroundImage = 'url("' + el.getAttribute('data-img') + '")'; el.parentNode.classList.remove('sans-photo'); }; im.src = el.getAttribute('data-img');
  });

  var f = document.getElementById('devis');
  if (!f) return;
  var NOMS = { 'petits-travaux': 'Petits travaux et bricolage', 'menage': 'Ménage et entretien', 'airbnb': 'Logements Airbnb', 'autre': 'Autre demande' };
  try { var q = new URLSearchParams(location.search).get('service'); if (q && NOMS[q]) f.service.value = q; } catch (e) {}

  var SUPA_URL = 'https://tmxkgxehlvrzjrbxqrpl.supabase.co', SUPA_KEY = 'sb_publishable_2igJPclD1o50Y-r8uI5Ebw_JMEvAlk-';
  var enLigne = /(^|\.)toutalis\.fr$/i.test(location.hostname);
  var retour = document.getElementById('retour'), bouton = f.querySelector('button[type="submit"]');
  function dire(t, ok) { retour.textContent = t; retour.className = 'message ' + (ok ? 'ok' : 'err'); }

  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var civ = f.querySelector('input[name="civilite"]:checked');
    var v = function (n) { return String(f[n].value || '').trim(); };
    var d = { civilite: civ ? civ.value : '', nom: v('nom'), prenom: v('prenom'), tel: v('tel'), email: v('email'), adresse: v('adresse'), cp: v('cp'), ville: v('ville'), service: v('service'), message: v('message') };
    for (var k in d) if (!d[k]) { dire('Tous les champs sont obligatoires : il manque « ' + ({ civilite: 'Madame / Monsieur', nom: 'Nom', prenom: 'Prénom', tel: 'Téléphone', email: 'E-mail', adresse: 'Adresse', cp: 'Code postal', ville: 'Ville', service: 'Service', message: 'Votre besoin' })[k] + ' ».', false); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) { dire('L’adresse e-mail ne semble pas complète.', false); return; }
    if (!enLigne) { dire('Aperçu : l’envoi est désactivé ici. Sur toutalis.fr, la demande arrivera par e-mail.', true); return; }
    bouton.disabled = true; bouton.textContent = 'Envoi…';
    var corps = { action: 'site-contact', env: 'prod', civilite: d.civilite, nom: d.nom, prenom: d.prenom, tel: d.tel, email: d.email, adresse: d.adresse, cp: d.cp, ville: d.ville,
      sujet: 'Toutalis — Demande de devis : ' + (NOMS[d.service] || d.service), message: 'Demande déposée sur toutalis.fr\nService : ' + (NOMS[d.service] || d.service) + '\n\n' + d.message };
    fetch(SUPA_URL + '/functions/v1/bluewavea-site', { method: 'POST', headers: { apikey: SUPA_KEY, authorization: 'Bearer ' + SUPA_KEY, 'content-type': 'application/json' }, body: JSON.stringify(corps) })
      .then(function (r) { return r.json().catch(function () { return null; }); })
      .then(function (r) {
        if (r && r.ok) { f.reset(); dire('Merci, votre demande est bien partie. Nous vous recontactons rapidement.', true); }
        else dire('L’envoi n’a pas abouti. Appelez-nous au 06 50 37 89 30 ou écrivez à contact@toutalis.fr.', false);
      })
      .catch(function () { dire('L’envoi n’a pas abouti. Appelez-nous au 06 50 37 89 30 ou écrivez à contact@toutalis.fr.', false); })
      .then(function () { bouton.disabled = false; bouton.textContent = 'Envoyer ma demande'; });
  });
})();
