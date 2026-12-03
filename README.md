# LeaderHub · Cadence

Application de gestion de projet en deux parties :

| Partie | Dossier | Technologie | Adresse |
| --- | --- | --- | --- |
| **API** | `src/` | Bun, SQLite, Redis | https://localhost:3000 |
| **Interface web** | `web/` | Next.js, Redux Toolkit, Tailwind | https://localhost:3001 |

L'interface reproduit les maquettes « Cadence » du dossier `designtofollownext/` et
lit toutes ses données dans l'API.

## Démarrer

Il faut trois fenêtres de terminal.

```powershell
# 1. Redis (cache, sessions, limite de requêtes, file d'attente)
~\redis\start.bat

# 2. L'API — à la racine du projet
bun install
bun run dev

# 3. L'interface web
cd web
bun install
bun run dev
```

Ouvrir ensuite **https://localhost:3001** et se connecter :

| E-mail | Mot de passe | Rôle |
| --- | --- | --- |
| `camille@atelier-nord.fr` | `Cadence!2026` | Admin (propriétaire) |
| `lucas@atelier-nord.fr` | `Cadence!2026` | Chef de projet |
| `thomas@atelier-nord.fr` | `Cadence!2026` | Contributeur |

Ces comptes sont créés au premier démarrage (`src/database/seed.ts`). Le mot de passe
vient de `SEED_PASSWORD` dans `.env`.

Sans Redis l'API fonctionne quand même : les sessions restent en mémoire, le cache et
la limite de requêtes sont désactivés, seule la file d'attente (`/jobs`) est indisponible.

### Commandes utiles

| Commande | Où | Effet |
| --- | --- | --- |
| `bun run dev` | racine | API avec rechargement automatique |
| `bun test` | racine | 25 tests de l'API (base SQLite temporaire, base Redis n° 15) |
| `bun run typecheck` | racine et `web/` | Vérifie les types TypeScript |
| `bun src/database/seed.ts --bulk` | racine | Ajoute 500 membres, 300 projets et quelques milliers de cartes pour essayer la pagination (ne se retire pas tout seul) |
| `bun run dev` | `web/` | Interface web en HTTPS |

### Configuration

Tout se règle dans `.env` (modèle : `.env.example`). `src/config/index.ts` est le seul
fichier qui lit ces variables. Les plus importantes :

| Variable | Rôle |
| --- | --- |
| `PORT` | Port de l'API (3000) |
| `WEB_ORIGIN` | Seule adresse web autorisée à appeler l'API depuis un navigateur |
| `SQLITE_PATH` | Fichier de la base de données |
| `REDIS_URL` | Adresse de Redis |
| `RATE_LIMIT_MAX`, `LOGIN_RATE_LIMIT_MAX` | Requêtes et tentatives de connexion permises par minute et par adresse IP |
| `SESSION_SECONDS` | Durée d'une session |

Côté web, `web/.env.local` contient `NEXT_PUBLIC_API_URL` (l'adresse de l'API).

## Architecture de l'API

```
src/
├── index.ts            Point d'entrée : données de démonstration, worker, serveur
├── server.ts           Bun.serve (HTTPS) → passe chaque requête à app.ts
├── app.ts              Le trajet d'une requête (voir ci-dessous)
├── config/             Lecture de .env
├── http/
│   ├── router.ts       Associe « méthode + chemin » à une fonction
│   └── responses.ts    json(), HttpError, lecture du body, pagination
├── middleware/         Limite de requêtes, CORS, protection CSRF
├── modules/            Une fonctionnalité = un dossier
│   ├── auth/           routes.ts
│   ├── users/          routes.ts + service.ts   (membres, profil, préférences)
│   ├── projects/       routes.ts + service.ts   (projets, chiffres du tableau de bord)
│   ├── tasks/          routes.ts + service.ts   (cartes du Kanban)
│   └── system/         routes.ts                (/, /metrics, /dashboard, /quiz, /jobs)
├── services/           Cache, sessions et file d'attente (Redis)
├── database/           Connexion SQLite, tables, Redis, données de démonstration
├── workers/            Tâches lourdes exécutées dans un autre thread
└── dashboard/          Le testeur de routes (https://localhost:3000/dashboard)
```

Dans chaque module, **`routes.ts`** parle HTTP (lit la requête, renvoie la réponse) et
**`service.ts`** parle à la base de données (SQL et règles de validation). Une route ne
contient jamais de SQL, un service ne connaît jamais `Request` ni `Response`.

### Le trajet d'une requête (`src/app.ts`)

1. **CORS** — les en-têtes qui autorisent l'interface web (`WEB_ORIGIN`) à lire la réponse.
2. **Origine** — une requête qui modifie des données et vient d'un autre site est refusée (403).
3. **Limite de requêtes** — trop de requêtes depuis la même adresse IP : 429.
4. **Routeur** — route inconnue : 404 ; mauvaise méthode : 405.
5. **Session** — le cookie `session_id` est cherché dans Redis ; sans session : 401.
6. **Rôle** — certaines routes sont réservées (par exemple inviter un membre : Admin) : 403.
7. **Fonction de la route** — une erreur `HttpError` lancée n'importe où devient une réponse JSON.

### Sécurité

- Mots de passe hachés avec `Bun.password` ; le hachage ne sort jamais de `users/service.ts`.
- Cookie de session `HttpOnly; Secure; SameSite=Lax` : illisible depuis JavaScript.
- L'utilisateur est relu en base à chaque requête : un changement de rôle s'applique tout de suite.
- Toutes les requêtes SQL utilisent des paramètres (`?`), jamais de texte collé.
- Tentatives de connexion limitées (`LOGIN_RATE_LIMIT_MAX`).

## Routes de l'API

Toutes les routes `/api/...` demandent d'être connecté, sauf `POST /api/auth/login`.
Les erreurs ont toujours la forme `{ "error": "message", "details": { "champ": "message" } }`.

| Méthode | Chemin | Rôle requis | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | — | Se connecter (`email`, `password`) |
| GET | `/api/auth/me` | connecté | L'utilisateur connecté |
| POST | `/api/auth/logout` | connecté | Se déconnecter |
| GET | `/api/dashboard/stats` | connecté | Les trois chiffres du tableau de bord (cache Redis) |
| GET | `/api/projects?page=&limit=&search=` | connecté | Liste paginée des projets |
| GET | `/api/projects/:id` | connecté | Un projet et le nombre de cartes par colonne |
| POST | `/api/projects` | sauf Client | Créer un projet |
| PATCH | `/api/projects/:id` | sauf Client | Modifier (seulement les champs envoyés) |
| DELETE | `/api/projects/:id` | sauf Client | Supprimer un projet et ses cartes |
| GET | `/api/projects/:id/tasks?column=&limit=&after=` | connecté | Les cartes d'une colonne |
| POST | `/api/projects/:id/tasks` | sauf Client | Créer une carte |
| PATCH | `/api/tasks/:id` | sauf Client | Déplacer ou modifier une carte (titre, description, pôle, échéance, responsable, en revue) |
| GET | `/api/tasks/mine?page=&limit=&done=1` | connecté | « Mes tâches » : les cartes assignées à l'utilisateur connecté |
| DELETE | `/api/tasks/:id` | sauf Client | Supprimer une carte |
| GET | `/api/members?page=&limit=&search=` | connecté | Liste paginée des membres |
| POST | `/api/members` | Admin | Inviter un membre (`password` facultatif : mot de passe provisoire) |
| PATCH | `/api/members/:id` | Admin | Changer un rôle |
| DELETE | `/api/members/:id` | Admin | Retirer un membre |
| PATCH | `/api/account/profile` | connecté | Modifier son nom et son e-mail |
| PATCH | `/api/account/preferences` | connecté | Modifier ses préférences |
| PATCH | `/api/account/password` | connecté | Changer son mot de passe (`currentPassword`, `newPassword`) |

Routes publiques hors `/api` : `/` (état), `/metrics`, `/dashboard` (testeur de routes),
`/quiz`, `/cookies`, `/cookies/read`. `/jobs` demande d'être connecté.

### Deux sortes de pagination

- **Par numéro de page** (projets, membres) : `?page=2&limit=20`. La réponse est
  `{ items, total, page, limit, pages }`. Simple, et permet d'afficher « Page 2 sur 7 ».
- **Par curseur** (cartes d'une colonne) : `?limit=20&after=4:57`. La réponse est
  `{ items, total, nextCursor }` ; on renvoie `nextCursor` dans `after` pour avoir la
  suite. Les cartes bougent sans arrêt : avec un curseur, aucune carte n'est sautée
  ou répétée quand la colonne change entre deux requêtes.

## Architecture de l'interface web

```
web/src/
├── app/                      Une page = un dossier (routeur de Next.js)
│   ├── layout.tsx            Polices, fond, store Redux, barre de chargement
│   ├── connexion/            Écran de connexion
│   └── (app)/                Pages qui demandent une session (barre latérale)
│       ├── projets/          Tableau de bord
│       ├── projets/gestion/  Créer, modifier, supprimer un projet
│       ├── kanban/[id]/      Le tableau d'un projet
│       ├── mes-taches/       Les tâches assignées à l'utilisateur connecté
│       ├── membres/          Membres et rôles
│       └── parametres/       Profil, préférences, déconnexion
├── components/               AppShell, Sidebar, KanbanColumn, TaskEditDialog, TopProgress, ui.tsx
├── store/
│   ├── api.ts                TOUS les appels à l'API (RTK Query)
│   ├── uiSlice.ts            Petit état d'interface
│   └── store.ts              Le store Redux
└── lib/                      Types, formatage des dates, hooks
```

| Écran | Adresse | Maquette dans `designtofollownext/` |
| --- | --- | --- |
| Connexion | `/connexion` | `connexion_cadence` |
| Tableau de bord | `/projets` | `tableau_de_bord_cadence` |
| Gestion des projets | `/projets/gestion` | `gestion_des_projets_crud_cadence` |
| Kanban | `/kanban/:id` | `vue_projet_kanban_cadence` |
| Mes tâches | `/mes-taches` | lien présent dans `tableau_de_bord_cadence`, écran dans le même style |
| Membres | `/membres` | `membres_r_les_crud_cadence` |
| Paramètres | `/parametres` | `param_tres_d_connexion_cadence` |

### Comment l'interface parle à l'API

Aucun composant n'appelle `fetch` lui-même. `web/src/store/api.ts` décrit chaque route
une fois, et RTK Query fabrique un hook par route :

```tsx
const projects = useGetProjectsPageQuery({ page: 1, limit: 6, search: "" });
// projects.data, projects.isLoading, projects.isFetching, projects.error
```

- **Cache** — deux composants qui demandent la même chose ne font qu'une requête.
- **Étiquettes (tags)** — créer un projet « invalide » l'étiquette `Projects` : toutes
  les listes de projets se rechargent seules.
- **Cookie** — `credentials: "include"` envoie le cookie de session à chaque requête.
- **Session expirée** — un 401 pendant la visite renvoie à l'écran de connexion.

### Ce qui rend l'interface fluide

| Technique | Où | Effet |
| --- | --- | --- |
| Chargement infini | tableau de bord, colonnes Kanban | 20 éléments par requête, la suite arrive en défilant |
| Virtualisation (`@tanstack/react-virtual`) | tableau de bord, colonnes Kanban | Seules les lignes visibles existent dans la page, même avec des milliers d'éléments |
| Pagination par page | gestion des projets, membres | « Précédent / Suivant » |
| Mise à jour optimiste | déplacer ou supprimer une carte, préférences | L'écran change tout de suite ; annulation si l'API refuse |
| Recherche différée (300 ms) | tableau de bord, membres | Une requête quand on arrête de taper, pas une par touche |
| Squelettes et barre de chargement | partout | On voit toujours que quelque chose charge |
| `memo` / `useCallback` | lignes de projets, cartes | Une ligne n'est redessinée que si elle change |

## Mettre en ligne (démonstration)

Un seul dépôt GitHub pour tout le projet. L'API va sur **Render**, l'interface sur **Vercel**.

```
navigateur ──► Vercel (interface Next.js) ──/api/...──► Render (API Bun) ──► Redis (Render Key Value)
```

Le navigateur ne parle qu'à l'adresse Vercel : Next.js fait suivre les appels `/api/...`
à l'API (`rewrites` dans `web/next.config.ts`). C'est ce qui permet au cookie de session
de fonctionner, car deux sites différents le perdraient.

### 1. GitHub

```powershell
git init
git add .
git commit -m "Premier commit"
git branch -M main
git remote add origin https://github.com/<ton-compte>/leaderhub.git
git push -u origin main
```

`.env`, les certificats et la base SQLite ne sont pas envoyés (`.gitignore`).

### 2. Render (API + Redis)

Sur render.com : **New > Blueprint**, choisir le dépôt. Le fichier `render.yaml` crée
l'API (à partir du `Dockerfile`) et Redis. Render demande deux valeurs :

| Variable | Valeur |
| --- | --- |
| `SEED_PASSWORD` | Le mot de passe des comptes de démonstration en ligne (à choisir) |
| `WEB_ORIGIN` | L'adresse Vercel, sans `/` final. Pas encore connue : mettre une valeur provisoire et la corriger à l'étape 4 |

Noter l'adresse de l'API, par exemple `https://leaderhub-api.onrender.com`.

### 3. Vercel (interface)

Sur vercel.com : **Add New > Project**, choisir le même dépôt, puis :

- **Root Directory** : `web`
- **Environment Variables** : `API_PROXY_TARGET` = l'adresse de l'API sur Render

Ne pas définir `NEXT_PUBLIC_API_URL` sur Vercel (elle ne sert que sur ta machine).

### 4. Relier les deux

Dans Render, mettre l'adresse Vercel (par exemple `https://leaderhub.vercel.app`) dans
`WEB_ORIGIN`, puis enregistrer : l'API redémarre. Sans cela, se connecter répond
« Origine non autorisée ».

### À savoir pour une démonstration

- **Les données repartent de zéro** à chaque redémarrage de l'API : le disque gratuit de
  Render n'est pas conservé, et l'API recrée les données de démonstration au démarrage.
  Tout ce qui a été ajouté en ligne est donc perdu.
- **Mise en veille** : l'offre gratuite de Render endort l'API après une période sans
  visite ; le premier appel peut alors prendre environ une minute. Ouvrir le site
  quelques minutes avant de le montrer.
- En ligne l'API reçoit du HTTP simple : c'est Render qui fournit le HTTPS. Elle ne
  démarre en HTTPS que si les fichiers de `certs/` existent (`src/server.ts`).

## Apprentissage Bun

Les scripts du dossier `scripts/` (shell, spawn, DNS, WebView, cron, Node-API, FFI) sont
indépendants de l'application : `bun scripts/<nom>.ts`. Le quiz de la phase 4 est sur
https://localhost:3000/quiz.

## Limites connues

- « Continuer avec Google », « Mot de passe oublié » et « Créer un espace » sont
  affichés comme sur la maquette mais ne sont pas branchés.
- Il n'y a pas d'envoi d'e-mail : l'administrateur donne un mot de passe provisoire au
  membre invité, qui le change ensuite dans Paramètres. Sans mot de passe provisoire,
  le membre apparaît dans la liste mais ne peut pas se connecter.
- Changer son mot de passe ne ferme pas les sessions déjà ouvertes sur d'autres appareils.
- Une carte glissée arrive en haut de la colonne d'arrivée ; on ne peut pas réordonner
  les cartes à l'intérieur d'une colonne.
