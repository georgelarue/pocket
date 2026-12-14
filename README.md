# Pouch

Envoie des fichiers dans une pochette en papier kraft. Le destinataire l'attrape, la retourne, la secoue, puis télécharge les fichiers un par un. Les liens expirent après 24 h.

Rendu 3D avec [three.js](https://threejs.org), stockage et fonctions avec [Supabase](https://supabase.com). Aucune étape de build.

## Lancer en local

1. Dans `config.js`, mets l'URL et la clé publique (`publishable`) de ton projet Supabase.
2. Sers le dossier : `python3 -m http.server 8000`, puis ouvre http://localhost:8000.

## Contrôles

| Action | Souris / doigt | Autre |
|---|---|---|
| Déplacer la pochette | glisser dessus | |
| La faire tourner | glisser sur le fond | |
| La retourner | bouton « Retourner » | |
| La secouer | la secouer avec la souris | bouton « Secouer », ou le téléphone |
| Télécharger un fichier | cliquer sur sa carte | « Tout télécharger » |
| Porter / lancer une carte | la glisser et la relâcher | |

## Structure

- `src/api.js` : appels Supabase
- `src/scene.js` : scène 3D et interactions
- `src/app.js` : logique envoi et réception
- `supabase/` : schéma SQL (à ajouter avec `supabase db dump --schema public > supabase/schema.sql`)
