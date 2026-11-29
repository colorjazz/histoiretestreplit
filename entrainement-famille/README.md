# Cadence — entraînement en famille

Application web (React + Vite + TypeScript + Tailwind) qui donne à chaque membre de la famille son propre programme pour les machines d’Éconofitness et un aperçu de la progression des autres.

## Démarrer

```bash
cd entrainement-famille
npm install
cp .env.example .env   # puis remplir les clés (facultatif)
npm run dev
```

Au premier lancement : « Créer ma famille » ou « Explorer avec une famille de démonstration » (4 membres, 9 semaines d’historique).

## Fonctions

- **Programme selon l’objectif** (perte de poids, masse, force, endurance, tonification, santé) et le niveau, planifié automatiquement sur les jours choisis. Zone Platine incluse pour les membres Platine/Extra.
- **Bibliothèque de 46 exercices** Éconofitness (machines guidées, poulies, haltères, Smith, Zone Platine, cardio) avec une illustration du début et de la fin du mouvement, les consignes et l’erreur fréquente.
- **Calendrier mensuel** : flamme sur les jours complétés, séances prévues et manquées, vue « Moi » ou « Famille ».
- **Invitations** : planifier une séance à une date future et inviter des membres ; ils reçoivent une notification avec Accepter / Décliner, et la séance s’ajoute à leur calendrier.
- **Séance guidée** : ressenti et énergie avant, charges et répétitions par série (suggestion de +5 lb quand la cible est atteinte), minuterie de repos, « avec qui », ressenti et effort après, puis célébration.
- **Entraînements personnalisés** : création, modification, copie d’une séance du programme ou d’un membre de la famille.
- **Santé** : poids, sommeil, fréquence cardiaque au repos, tension, stress, courbatures, graphiques. Le poids n’est partagé que si le membre l’autorise.
- **Progression** : niveaux et barre d’expérience, séries hebdomadaires (semaines consécutives où l’objectif est atteint), 20 badges.
- **Coach IA (Gemini)** : conversation, analyse de progression, génération d’entraînements à partir des machines du gym. Des recommandations locales fonctionnent sans clé.
- **Spotify** : listes associées à un type de séance et jouées pendant l’entraînement (lecteur intégré, aucune clé requise), suggestions de listes, et avec un compte connecté : vos listes, création de liste, nouveaux épisodes des balados suivis.

## Clés (fichier `.env`)

| Variable | Rôle |
| --- | --- |
| `GEMINI_API_KEY` | Clé Google AI Studio. Elle reste côté serveur : le navigateur appelle `/api/gemini`, relayé par Vite. |
| `VITE_GEMINI_MODEL` | Modèle utilisé (défaut `gemini-flash-latest`). |
| `VITE_SPOTIFY_CLIENT_ID` | Client ID d’une app créée sur developer.spotify.com. Déclarer l’URL de l’app (ex. `http://127.0.0.1:5173/`) comme Redirect URI. Tant que l’app Spotify est en mode développement, chaque compte de la famille doit être ajouté dans « User Management ». |

## Limites actuelles

- Les données sont stockées **dans le navigateur** (localStorage) : la famille partage un appareil (sélecteur de profil) ou transfère les données par Export / Import. Pour synchroniser plusieurs téléphones, il faudra brancher une base partagée (Firebase ou Supabase) derrière `src/lib/store.ts`.
- Les notifications sont internes à l’app, plus une notification de l’appareil si elle est autorisée ; de vraies notifications push entre téléphones demandent aussi ce serveur.
- Le proxy Gemini n’existe qu’avec `npm run dev` / `npm run preview`. Pour un hébergement statique, il faut une petite fonction serveur équivalente.
- Les illustrations ont été générées par IA (`npm run images` les régénère) ; elles sont indicatives.

## Structure

- `src/data/exercises.json` — exercices et machines
- `src/lib/program.ts` — génération du programme et planification
- `src/lib/gamification.ts` — XP, niveaux, séries, badges
- `src/lib/store.ts` — état, invitations, notifications, persistance
- `src/lib/ai.ts`, `src/lib/spotify.ts` — intégrations
- `src/pages/*` — écrans
