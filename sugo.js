// DREAMR — súgóoldal (10. szakasz, O06): az elérhetőséget a site.json-ból tölti, hogy egy helyen kelljen megadni.
(function(){
  const box = document.getElementById('contact');
  if (!box) return;
  const EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i;
  fetch('site.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null).then(site => {
    const email = site && typeof site.contactEmail === 'string' && EMAIL.test(site.contactEmail) ? site.contactEmail : null;
    box.textContent = '';
    if (email) {
      const a = document.createElement('a'); a.href = 'mailto:' + email; a.textContent = email;
      box.append('E-mail: ', a);
    } else {
      box.textContent = 'A kapcsolati e-mail cím hamarosan itt lesz. A béta tesztelői a meghívóban kapott csatornán jelezhetnek.';
    }
  });
})();
