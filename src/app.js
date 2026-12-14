// Logique de l'appli : mode envoi (sans ?p=) ou mode réception (?p=TOKEN).
(() => {
  const $ = id => document.getElementById(id);
  const token = new URLSearchParams(location.search).get('p');
  const say = (title, sub = '') => { $('h1').innerHTML = title; $('sub').textContent = sub; };
  const msg = t => { $('msg').textContent = t; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const MAX_FILES = 8, MAX_BYTES = 25 * 1024 * 1024;

  /* ---------- réception ---------- */
  let received = [];

  async function downloadOne(f) {
    try {
      const href = await api.sign(token, f.i, f.name, true, 120);
      const a = Object.assign(document.createElement('a'), { href, download: f.name });
      document.body.append(a); a.click(); a.remove();
    } catch { msg('Téléchargement impossible : la pochette a peut-être expiré.'); }
  }

  async function receive() {
    say('On t’a envoyé une <i>pochette</i>', 'Attrape-la, retourne-la, secoue-la. Clique sur une carte pour la télécharger.');
    $('rowR').hidden = false;
    $('flip').onclick = Scene.flip;
    $('shake').onclick = Scene.shake;
    Scene.on.download = downloadOne;
    Scene.on.count = n => {
      $('left').textContent = n ? `${n} fichier${n > 1 ? 's' : ''} dans la pochette` : 'La pochette est vide.';
      $('dlAll').hidden = n > 0;
    };
    $('dlAll').onclick = async () => { for (const f of received) { await downloadOne(f); await wait(450); } };
    try {
      const d = await api.rpc('bag_open', { p_token: token });
      if (d.status !== 'ok') throw new Error('gone');
      received = d.files;
      Scene.setFiles(received);
    } catch {
      $('rowR').hidden = true;
      say('Cette pochette s’est <i>envolée</i>', 'Les pochettes disparaissent après 24 h, ou le lien est incorrect.');
    }
  }

  /* ---------- envoi ---------- */
  function send() {
    say('Glisse tes fichiers dans la <i>pochette</i>', `${MAX_FILES} fichiers max · 25 Mo chacun · lien valable 24 h`);
    $('rowS').hidden = false;
    Scene.setFlap(true);
    const picked = [];

    const add = list => {
      msg('');
      for (const f of list) {
        if (picked.length >= MAX_FILES) { msg(`Une pochette contient ${MAX_FILES} fichiers maximum.`); break; }
        if (f.size > MAX_BYTES) { msg(`« ${f.name} » dépasse 25 Mo.`); continue; }
        if (!f.size) continue;
        picked.push(f);
        Scene.dropIn({ name: f.name, size: f.size });
      }
      $('seal').disabled = !picked.length;
      $('left').textContent = picked.length ? `${picked.length} fichier${picked.length > 1 ? 's' : ''} prêt${picked.length > 1 ? 's' : ''}` : '';
    };

    $('pick').onclick = () => $('files').click();
    $('files').onchange = e => { add([...e.target.files]); e.target.value = ''; };
    addEventListener('dragover', e => e.preventDefault());
    addEventListener('drop', e => { e.preventDefault(); add([...e.dataTransfer.files]); });

    $('seal').onclick = async () => {
      $('seal').disabled = true;
      say('On ferme la <i>pochette</i>…', 'Envoi des fichiers.');
      Scene.setFlap(false);
      try {
        const c = await api.rpc('bag_create');
        if (c.error) throw new Error(c.error === 'rate' ? 'Doucement ! Réessaie dans quelques minutes.' : 'Création impossible.');
        await Promise.all(picked.map((f, i) => api.upload(c.token, i, f)));
        const s = await api.rpc('bag_seal', { p_token: c.token, p_names: picked.map(f => f.name) });
        if (s.error) throw new Error('Impossible de fermer la pochette.');
        const url = `${location.origin}${location.pathname}?p=${s.token}`;
        say('Ta pochette est <i>fermée</i>', 'Partage ce lien. Il reste valable 24 h, puis disparaît.');
        $('rowS').hidden = true; $('left').textContent = '';
        $('link').textContent = url; $('res').hidden = false;
        $('copy').onclick = async () => {
          await navigator.clipboard.writeText(url).catch(() => {});
          $('copy').textContent = 'Copié'; setTimeout(() => { $('copy').textContent = 'Copier'; }, 1600);
        };
      } catch (err) {
        Scene.setFlap(true);
        say('Oups, la pochette a <i>craqué</i>');
        msg(err.message);
        $('seal').disabled = false;
      }
    };
  }

  token ? receive() : send();
})();
