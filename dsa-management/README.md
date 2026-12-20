# DSA MANAGEMENT

LA MAISON DE LA DESTINÉE – CENTRE EDEN BINGERVILLE

Application web de la **Direction de Suivi des Âmes** – MA MAISON DE LA DESTINÉE, Centre EDEN Bingerville.
React (interface) · Node.js/Express (API) · PostgreSQL (base) · hébergement Render.

## Fonctions
- Comptes individuels (administrateur / agent), mot de passe provisoire à changer à la première connexion
- Enregistrement d'un visiteur (nom, prénoms, téléphone, quartier, date, invitant, autorisations d'appel / WhatsApp)
- Un visiteur = une fiche ; chaque retour = une nouvelle visite dans son historique
- Détection des doublons (même numéro, ou même nom et prénoms) avant création
- Répertoire avec recherche et filtres ; fiche détaillée ; liste « À relancer »
- Suivis (appel, WhatsApp, SMS, visite…) avec date de prochaine relance
- **Consentements** : un appel ou un message WhatsApp ne peut être enregistré que si la personne a donné son accord ; l'accord peut être retiré (historique conservé)
- Tableau de bord, export Excel, journal des actions (administrateur)
- Historique : import des 135 personnes / 136 visites de la liste PDF (relançable sans doublon)
- **Membres du Centre EDEN** : bouton « Basculer » pour les personnes qui prennent le Centre EDEN comme église, page dédiée, retrait possible
- Répertoire classé de A à Z avec filtre par lettre ; **recherche instantanée** (barre du haut) par nom, prénom, code ou numéro de téléphone (avec ou sans espaces, +225)

## Déploiement sur Render
1. Mettre ce dossier dans un dépôt GitHub privé.
2. Render → New → Blueprint → choisir le dépôt (le fichier `render.yaml` crée la base et le service).
3. Renseigner `ADMIN_EMAIL` et `ADMIN_PASSWORD` (10 caractères min., majuscule, minuscule, chiffre) : le compte administrateur est créé au premier démarrage, avec changement de mot de passe obligatoire.
4. Après le premier déploiement réussi, passer `IMPORT_HISTORIQUE` à `false` (l'historique est alors en base).
5. Se connecter, créer les comptes des 3 à 5 agents depuis « Utilisateurs ».

Les plans `starter` / `basic-256mb` sont payants : volontaire, car une base gratuite Render est supprimée au bout de 30 jours. Activer les sauvegardes de la base dans Render.

## Données réelles : jamais dans GitHub
Le fichier `db/historique.json` contient les noms et sujets de prière des personnes suivies : **il n'est pas publié sur GitHub** (listé dans `.gitignore`). Sur Render : Environment → *Secret Files* → créer `historique.json` avec le contenu du fichier fourni, puis garder `HISTORIQUE_PATH=/etc/secrets/historique.json`. En local, placer le fichier dans `db/`.

## Interface sur Netlify (facultatif)
Render suffit (il sert aussi l'interface). Pour utiliser Netlify : créer le service Render d'abord, remplacer l'adresse dans `netlify.toml`, définir sur Render `ALLOWED_ORIGINS` (adresse Netlify) et `TRUST_PROXY_HOPS=2`, puis créer le site Netlify avec ce dossier comme *Base directory*.

## Lancer en local
```
# définir d'abord les variables de .env.example dans le terminal (export NOM=valeur)
cd client && npm install && npm run build
cd ../server && npm install
node src/import-historique.js   # une fois
node src/index.js               # http://localhost:3000
```
Développement de l'interface : `cd client && npm run dev` (proxy vers le port 3000).

## Données et protection
- Les registres de visiteurs d'une église peuvent révéler des convictions religieuses : accès strictement limité aux agents habilités, comptes individuels, désactivation immédiate possible, journal des actions.
- Mots de passe hachés (bcrypt), session par cookie HttpOnly, limitation des tentatives de connexion, protection CSRF, en-têtes de sécurité (helmet).
- À faire avant la mise en production : vérifier les obligations applicables auprès de l'ARTCI (déclaration / autorisation de traitement), informer les visiteurs de l'usage de leurs données, définir une durée de conservation.
- Le PDF source ne contient ni téléphones ni quartiers : ces champs sont vides et signalés « à vérifier ». Aucun consentement n'est présumé pour les personnes importées.

## Structure
- `db/schema.sql` : tables `utilisateurs`, `visiteurs`, `visites`, `suivis`, `consentements`, `historique_actions`
- `db/historique.json` : données importées de la liste PDF
- `server/src` : API · `client/src` : interface
