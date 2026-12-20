# La Maison de la Destinée — Centre Eden Bingerville

**Que la Vérité Biblique**

Application web de l'église : enseignements bibliques, pensées du jour, citations et annonces — avec comptes sécurisés, rôles admin/pasteur et publications partagées via **Supabase**.

## Arborescence

```
site/
├── index.html          # page unique (structure + modales)
├── css/style.css       # identité visuelle (bleu nuit & or)
├── js/
│   ├── config.js       # ← VOS CLÉS SUPABASE À RENSEIGNER ICI
│   ├── store.js        # couche de données (Supabase ou mode démo)
│   └── app.js          # interface (filtres, partage, auth, publication)
├── sql/schema.sql      # schéma complet + règles de sécurité RLS
├── img/banner.png      # bannière officielle
└── README.md           # ce fichier
```

## 1. Lancer en mode démo (sans rien configurer)

Ouvrir `index.html` dans un navigateur, ou servir le dossier :

```bash
python3 -m http.server 8000
# puis http://localhost:8000
```

Tant que `js/config.js` est vide, l'app fonctionne en **mode démo** : les publications sont enregistrées dans le navigateur (localStorage), comme la maquette d'origine.

## 2. Créer votre projet Supabase (gratuit, ~5 minutes)

1. Aller sur **https://supabase.com** → **Sign up** (compte gratuit).
2. **New project** :
   - nom : `la-maison-de-la-destinee`
   - mot de passe de base de données : noter-le en lieu sûr
   - région : choisir la plus proche des utilisateurs (Europe ou Afrique si proposée)
3. Attendre la création (~2 minutes), puis **Settings → API** :
   - **Project URL** → à coller dans `SUPABASE_URL`
   - **anon public** → à coller dans `SUPABASE_ANON_KEY`
4. Coller les deux valeurs dans **`js/config.js`** entre guillemets.

> La clé `anon` est **publique par conception** : elle est protégée par les règles RLS du schéma. Ne jamais copier la clé `service_role` dans le front-end.

## 3. Exécuter le schéma SQL

1. Dans Supabase : **SQL Editor → New query**
2. Coller tout le contenu de **`sql/schema.sql`**
3. Cliquer **Run**

Créé automatiquement :
- table `profiles` (rôle : `admin` / `pasteur` / `membre`)
- table `posts` (publications + média image/audio/vidéo)
- bucket `medias` (stockage, lecture publique, écriture réservée admin/pasteur)
- règles **RLS** : lecture publique des publications, écriture réservée aux comptes autorisés, rôles protégés contre l'auto-modification

## 4. Créer le compte administrateur

1. Sur le site : **Connexion → Créer un compte** (votre e-mail + mot de passe).
2. Si l'confirmation par e-mail est activée : cliquer le lien reçu par mail.
   *(Pour tester rapidement : Supabase → Authentication → Providers → Email → désactiver « Confirm email ». Pour la production, le réactiver est recommandé.)*
3. Dans **SQL Editor**, exécuter en remplaçant l'e-mail :

```sql
insert into public.profiles (id, email, full_name, role)
select id, email,
       coalesce(raw_user_meta_data ->> 'full_name', split_part(email, '@', 1)),
       'admin'
from auth.users
where email = 'votre@email.com'
on conflict (id) do update set role = 'admin';
```

4. Se reconnecter sur le site : le badge affiche votre rôle, et **Espace administration** devient utilisable (publication + upload de média).

Pour donner les droits à un autre compte (pasteur) : même requête avec `'pasteur'`.

## 5. Déployer le site

Le site est 100 % statique : n'importe quel hébergement convient.

- **Netlify** (recommandé) : glisser-déposer le dossier `site/` sur https://app.netlify.com/drop
- **Vercel** : `npx vercel` depuis le dossier, ou importer un dépôt GitHub
- **GitHub Pages / Cloudflare Pages** : publier le dossier tel quel

Avant de déployer : **vérifier que `js/config.js` contient les clés de production**. HTTPS est obligatoire pour Supabase (fourni par tous ces hébergeurs).

## 6. Étape suivante : application mobile Expo

La même clé `anon` + les mêmes règles RLS serviront à l'app mobile **Expo** (React Native) : même base, mêmes comptes, mêmes publications. Le module `store.js` servira de référence pour la couche de données mobile.

## Ce qui a changé par rapport à la maquette

| Avant (maquette) | Maintenant (production) |
|---|---|
| Publications en localStorage | Base Supabase partagée (`posts`) |
| Formulaire ouvert à tous | Comptes + rôles admin/pasteur (RLS) |
| Pas de médias | Upload image/audio/video (bucket `medias`) |
| « Centre Eden » | **Centre Eden Bingerville** + slogan **Que la Vérité Biblique** |

## Limites actuelles

- **Notifications push** : pas encore implémentées (étape suivante avec Expo)
- **E-mail de confirmation** : à configurer dans Supabase (voir étape 4)
- Les comptes `membre` peuvent se connecter mais pas publier (par conception)

## Sécurité

- RLS activée sur toutes les tables : sans rôle, aucune écriture possible
- Le rôle ne peut être modifié que par un admin/pasteur ou depuis le service Supabase
- Ne jamais publier la clé `service_role`, ni de données sensibles dans le mode démo
