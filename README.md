# Ivoiretchat

Discussions anonymes 1-à-1 pour les Ivoiriens. Zéro compte, zéro pseudo, zéro historique.

**Démo en ligne :** https://ivoiretchat.onrender.com

Hébergée sur le plan gratuit de Render : le premier chargement peut prendre quelques secondes après une période d’inactivité.

## Captures

![Accueil d’Ivoiretchat](docs/screenshots/accueil.png)

![Discussion anonyme sur Ivoiretchat](docs/screenshots/discussion.png)

<img src="docs/screenshots/mobile.png" alt="Ivoiretchat sur mobile" width="320">

**Stack :** React + Vite + TypeScript + Tailwind CSS (client) · Node.js + `ws` WebSocket + TypeScript (serveur).

## Arborescence

```
ivoiretchat/
├── server/server.ts        # HTTP + WebSocket : file d'attente, paires, next, frappe, compteur, /api/city
├── shared/protocol.ts      # Types des messages client <-> serveur
├── src/
│   ├── main.tsx, App.tsx, index.css, types.ts
│   ├── components/         # Home, Chat, CityBanner (5 s), CookieBanner, TermsModal (CGU)
│   └── lib/                # useChat (WebSocket), icebreakers, storage (localStorage)
├── public/favicon.svg
├── index.html, vite.config.ts, tailwind.config.js, postcss.config.js
├── tsconfig.json, tsconfig.server.json
├── Dockerfile, .env.example, package.json
```

## Installation et lancement en local

Node.js 20 ou plus est requis.

```bash
cd Ivoiretchat
npm install
npm run dev
```

Ouvre http://localhost:5173 (le serveur WebSocket tourne sur le port 3001 et Vite le proxifie).
Pour tester, ouvre le site dans deux onglets (ou un onglet privé) et clique sur « Discuter avec un inconnu » dans chacun.

## Production (un seul processus)

```bash
npm install
npm run build      # construit le frontend dans dist/
npm start          # sert dist/ + WebSocket sur http://localhost:3001
```

Variables d'environnement (voir `.env.example`) : `PORT`, `ALLOWED_ORIGINS`, `TRUST_PROXY`.

## Mise en ligne

Il faut un hébergeur qui garde un processus Node actif et accepte les WebSockets
(Render, Railway, Fly.io, VPS…). Vercel / Netlify (serverless) ne conviennent pas pour le serveur.

### Option A : Render ou Railway (le plus simple)

```bash
git init && git add . && git commit -m "Ivoiretchat"
git remote add origin https://github.com/Juste012/Ivoiretchat.git
git push -u origin main
```

Crée un « Web Service » relié au dépôt avec :

- Build command : `npm install && npm run build`
- Start command : `npm start`
- Variable conseillée : `ALLOWED_ORIGINS=https://ton-domaine`

### Option B : Docker

```bash
docker build -t ivoiretchat .
docker run -d -p 3001:3001 --name ivoiretchat --restart unless-stopped ivoiretchat
```

### Option C : VPS Ubuntu (PM2 + Nginx + HTTPS)

```bash
sudo apt update && sudo apt install -y nginx certbot python3-certbot-nginx
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs
sudo npm i -g pm2

git clone https://github.com/Juste012/Ivoiretchat.git && cd Ivoiretchat
npm install && npm run build
pm2 start npm --name ivoiretchat -- start
pm2 save && pm2 startup
```

Nginx (`/etc/nginx/sites-available/ivoiretchat`), puis `sudo ln -s` vers `sites-enabled` :

```nginx
server {
  server_name ton-domaine.ci;
  location / {
    proxy_pass http://127.0.0.1:3001;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_read_timeout 3600s;
  }
}
```

```bash
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d ton-domaine.ci
```

## Comportement

- **Bandeau de ville** : `/api/city` lit les en-têtes de l'hébergeur (Vercel, Cloudflare) ou interroge ipwho.is
  côté serveur, sans GPS. Repli sur « Côte d'Ivoire ». Affiché exactement 5 s, jamais envoyé à l'interlocuteur.
- **Next** : 1er clic ou `Échap` = « Sûr ? » (3 s), 2e = Next →.
- **Signaler / Bloquer** : passe au suivant, empêche de recroiser cette personne pendant la session,
  et 3 signalements d'IP différentes en 10 min suspendent l'accès 10 min.
- **Anti-abus** : 5 messages / 3 s max, 500 caractères max, liens et numéros refusés pendant la 1re minute
  puis signalés au destinataire avec un avertissement.
- **Données** : tout est en mémoire. Aucun message n'est écrit sur disque ni en base de données.
- **Cookies** : consentement dans `localStorage` (`ivoiretchat_cookie_consent`). L'ambiance choisie n'est mémorisée que si tu acceptes.

## Vérification

```bash
npm run typecheck
```

## Tests

Tests du protocole WebSocket (appariement, ambiances, limites anti-abus), via `node:test` sans dépendance supplémentaire :

```bash
npm test
```

## Licence

[MIT](LICENSE)
