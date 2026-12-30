# La Maison de la Destinée – Centre Eden
Version 2.5 (30 décembre 2026), pour GitHub + Netlify.

## Nouveautés de la version 2.5

- **Partage WhatsApp et Facebook** : image, titre et adresse complets sur chaque page. L’image de partage a été refaite avec les bons horaires (l’ancienne indiquait « Dimanche 8h »).
- **Téléphone** : photos servies à la bonne taille, affiches à faire glisser, galerie limitée à six photos avec un bouton « Voir les photos ».
- **Prochain rendez-vous** : tient compte des événements spéciaux et de leur lieu ; les cartes indiquent « Ce soir », « Demain » ou « En ce moment ».
- **Affiches et photos** : même visionneuse, avec légende, numéro et glissement du doigt.
- **Administration** : photos de téléphone allégées automatiquement avant l’envoi, ajout de plusieurs photos à la fois, rubrique et description séparées, jusqu’à 60 photos. Les filtres de la galerie suivent les rubriques saisies.
- **Parole du jour** : 31 versets (Louis Segond 1910) au lieu de 11.
- **L’église** : vision, mission et valeurs ajoutées (textes à faire valider par le pasteur) ; listes et paragraphes possibles depuis l’administration.
- **Google** : sitemap.xml, robots.txt, adresse officielle, présentation de l’église écrite directement dans la page.

### Mettre à jour un site déjà en ligne

Remplacez les fichiers du dépôt GitHub par ceux de cette archive ; Netlify redéploie seul. Supprimez `public/robots.txt` s’il est encore présent dans le dépôt : il est désormais généré. Vos contenus publiés depuis /admin sont conservés. En contrepartie, si vous avez déjà publié depuis /admin, les 20 nouveaux versets et le nouvel ordre de la galerie ne remplacent pas les vôtres : ajoutez-les dans l’administration si vous les souhaitez.

## Aperçu local (site public)

Avec Node.js 22 ou supérieur installé, ouvrez un terminal à la racine du dossier décompressé puis exécutez :

```sh
npm run preview
```

Ouvrez ensuite http://127.0.0.1:8080 dans votre navigateur. Cet aperçu en lecture seule utilise le contenu initial livré dans l’archive ; aucun compte ni déploiement ne sont nécessaires. L’administration, les téléversements et la sauvegarde des modifications restent réservés au déploiement Netlify. Arrêtez l’aperçu avec Ctrl+C.

La version 2 conserve les données et fonctions de la version initiale ; elle modernise les couleurs, la typographie, l’accueil, les cartes, la navigation, les pages intérieures et le style de l’administration. Pour mettre à jour un site Netlify existant, déployez dans le même projet et conservez les variables et le stockage existants.

## Ce qui est inclus

- Site responsive violet et or, photographies et logo d'origine.
- Cultes du dimanche : adultes 08h30–10h30 ; jeunesse 11h00–13h00.
- Événements KABOWD 2026 et Soirée de la Traversée, cinq affiches originales.
- Toutes les rubriques de l’administration : photos, bannières, événements, prédications, parole, citations, présentation et mentions légales.
- Connexion administrateur indépendante de ChatGPT, déconnexion, contrôle serveur sur les écritures.
- Sauvegarde des contenus et photos dans Netlify Blobs (storage associé au nouveau site).
- Aucune intégration simulant un paiement réel.

## Installation sur GitHub et Netlify

1. Décompresser l'archive ZIP.
2. Créer un dépôt GitHub, de préférence privé, par exemple `centre-eden`.
3. Placer **tous les fichiers et dossiers à la racine du dépôt**, y compris `netlify.toml`, `package.json`, `public`, `server`, `scripts`, `netlify` et les fichiers cachés (.gitignore, .env.example). Ne pas déposer le ZIP lui-même.
4. Sur Netlify : Add new project / Import an existing project, choisir GitHub, autoriser le dépôt, puis le sélectionner.
5. Les réglages de compilation sont dans `netlify.toml` : commande `npm run build`, répertoire de publication `dist`, fonctions `netlify/functions`, Node 22. Ne pas publier le dossier `public` directement.
6. Dans Project configuration > Environment variables, créer une variable secrète **ADMIN_PASSWORD** ; choisir un mot de passe unique, aléatoire, d'au moins 16 caractères, le conserver dans un gestionnaire de mots de passe. Le rendre disponible aux Functions (ou à tous les scopes si nécessaire). Ne jamais l'écrire dans GitHub ou dans le code. Redéployer si nécessaire.
7. Lancer le déploiement. Une fois celui-ci terminé, visiter l'adresse Netlify du site, puis ajouter `/admin` à l'URL.
8. Saisir le mot de passe choisi. Publier les modifications avant de cliquer sur « Se déconnecter ».

**Important :** la méthode glisser-déposer d'un simple dossier statique ne suffit pas pour cette version. Il faut importer le dépôt GitHub et laisser Netlify construire et déployer les fonctions. Aucun mot de passe par défaut n'est fourni. L'administration reste bloquée si la variable secrète est absente ou trop courte.

## Administration et données

L'export reprend le contenu éditorial récupéré depuis le site actuel à la date de l'export. Le nouveau site Netlify démarre avec ce contenu ; ses modifications ultérieures sont indépendantes de l'aperçu ChatGPT et restent dans Netlify Blobs même après un nouveau déploiement sur ce même projet. Pour changer d'hébergeur ultérieurement, prévoir l'export/migration de ces données.

La session administrateur expire après 8 heures ; la déconnexion invalide le jeton serveur, et les accès directs aux API sont vérifiés. Le mot de passe est conservé uniquement dans les variables secrètes Netlify. Les cookies de session nécessitent HTTPS. Cinq tentatives de connexion sont admises par adresse IP sur 15 minutes. Un changement de mot de passe invalide les anciennes sessions. Une seule identité d'administration par mot de passe partagé est prévue, pas de gestion multi-utilisateurs. Les photos JPG, PNG et WebP sont réduites à 1600 px dans le navigateur avant l’envoi ; après réduction, la limite est de 4 Mo.

Les photos publiées sont publiques comme le reste du site. Le stockage Netlify Blobs nécessite un projet Netlify et peut être soumis aux quotas/frais de l'offre utilisée. Ne pas déposer de données confidentielles dans les photos ou textes publics.

## Vérifications

```sh
npm install
npm test
npm run build
```

Les tests locaux utilisent un stockage simulé : chargement de la page, horaires, accès refusé, connexion, publication, téléversement, déconnexion et limitation des tentatives. Le déploiement réel sur Netlify doit être vérifié après import ; il n'a pas été effectué dans cette livraison. Vérifier sur HTTPS : ouverture du site, accès /admin, connexion, ajout d'une affiche de test puis retrait et déconnexion ; une tentative de modification sans session doit être refusée.

Documentation :
- https://docs.netlify.com/build/functions/configuration/
- https://docs.netlify.com/build/data-and-storage/netlify-blobs/
- https://docs.netlify.com/build/functions/environment-variables/
