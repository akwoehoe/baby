# Baby Power-Up! 🔥👶

Gedeelde uitzetlijst, situatielijsten (meenemen, oppas, logeren…) en tips voor de eerste weken.
Eén `index.html` met alles erin, geen build-stap. Offline-first, sync via een Cloudflare Worker.

```
index.html       de hele app (HTML, CSS, JS en startdata)
sw.js            service worker: app werkt ook zonder bereik
manifest.json    installeren op Android
icon-192/512.png iconen
worker/          Cloudflare Worker voor het synchroniseren (worker.js + wrangler.toml)
```

## Online zetten
1. Zet deze map in een GitHub-repo op `main`.
2. Repo → Settings → Pages → Branch `main`, map `/ (root)`.

## Sync-worker
```bash
cd worker
npx wrangler kv namespace create BABY_KV   # plak het id in wrangler.toml
npx wrangler deploy
```
De worker heet `baby`, dus het adres is `https://baby.<jouw-subdomein>.workers.dev`.
Staat dat anders? Pas `API_URL` bovenin `index.html` aan.

Open de app, ga naar **Instellingen** en kopieer de link (`…#baby=<code>`). Stuur die naar je partner:
één keer openen is genoeg. De code in de link is het "wachtwoord" van jullie lijst.

### Hoe de sync werkt
Elke wijziging krijgt een tijdstempel (`upd`). Per item/tip/punt wint de nieuwste. Verwijderen is een
"grafsteen" (`del: true`), zodat een verwijderd item niet terugkomt. Je kunt dus offline wijzigen.

## Uitbreiden
- In de app: ＋-knop (lijst, situaties of tips) en het snelle invoerveld bovenaan de lijst.
- Nieuwe startitems, tips of situatiepunten: onderaan in het `data`-blok van `index.html`
  (de `id` komt uit de positie in de lijst, dus nooit herordenen of ertussen invoegen).
- Situaties: item aanvinken bij "Nodig bij", of in een situatie op "＋ Uit mijn lijst" tikken.
