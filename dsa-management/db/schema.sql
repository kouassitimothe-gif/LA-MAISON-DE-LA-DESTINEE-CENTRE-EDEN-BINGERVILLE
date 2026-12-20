-- DSA MANAGEMENT – schéma PostgreSQL (idempotent)
CREATE TABLE IF NOT EXISTS utilisateurs (
  id BIGSERIAL PRIMARY KEY,
  nom_complet VARCHAR(150) NOT NULL,
  email VARCHAR(190) UNIQUE NOT NULL,
  mot_de_passe_hash TEXT NOT NULL,
  role VARCHAR(10) NOT NULL DEFAULT 'agent' CHECK (role IN ('admin','agent')),
  actif BOOLEAN NOT NULL DEFAULT TRUE,
  doit_changer_mdp BOOLEAN NOT NULL DEFAULT TRUE,
  date_creation TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  derniere_connexion TIMESTAMPTZ
);

CREATE SEQUENCE IF NOT EXISTS visiteur_code_seq;
CREATE TABLE IF NOT EXISTS visiteurs (
  id BIGSERIAL PRIMARY KEY,
  code_visiteur VARCHAR(30) UNIQUE NOT NULL,
  nom VARCHAR(100) NOT NULL,
  prenoms VARCHAR(150) NOT NULL DEFAULT '',
  telephone VARCHAR(25),
  quartier VARCHAR(120),
  personne_invitation VARCHAR(150),
  confie_a VARCHAR(150),
  sujet_priere TEXT,
  origine VARCHAR(30) NOT NULL DEFAULT 'Dimanche',
  statut VARCHAR(20) NOT NULL DEFAULT 'Nouveau'
    CHECK (statut IN ('Nouveau','En suivi','Intégré','Injoignable','Pas de contact','Archivé')),
  a_verifier TEXT,
  date_creation TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS visiteurs_tel_uniq ON visiteurs(telephone) WHERE telephone IS NOT NULL;
CREATE INDEX IF NOT EXISTS visiteurs_nom_idx ON visiteurs(lower(nom), lower(prenoms));

CREATE TABLE IF NOT EXISTS visites (
  id BIGSERIAL PRIMARY KEY,
  visiteur_id BIGINT NOT NULL REFERENCES visiteurs(id) ON DELETE CASCADE,
  date_visite DATE NOT NULL,
  date_saisie TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  observations TEXT,
  source VARCHAR(30) NOT NULL DEFAULT 'Saisie',
  UNIQUE (visiteur_id, date_visite)
);

CREATE TABLE IF NOT EXISTS suivis (
  id BIGSERIAL PRIMARY KEY,
  visiteur_id BIGINT NOT NULL REFERENCES visiteurs(id) ON DELETE CASCADE,
  utilisateur_id BIGINT REFERENCES utilisateurs(id),
  canal VARCHAR(30) NOT NULL,
  date_suivi TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resultat VARCHAR(60),
  prochaine_relance DATE,
  observations TEXT
);
CREATE INDEX IF NOT EXISTS suivis_relance_idx ON suivis(prochaine_relance);

-- Chaque ligne = une décision (accordé ou retiré), l'état actuel = la plus récente par type.
CREATE TABLE IF NOT EXISTS consentements (
  id BIGSERIAL PRIMARY KEY,
  visiteur_id BIGINT NOT NULL REFERENCES visiteurs(id) ON DELETE CASCADE,
  type_contact VARCHAR(10) NOT NULL CHECK (type_contact IN ('appel','whatsapp')),
  accorde BOOLEAN NOT NULL,
  date_autorisation DATE NOT NULL DEFAULT CURRENT_DATE,
  source VARCHAR(40),
  utilisateur_id BIGINT REFERENCES utilisateurs(id),
  date_creation TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS consent_idx ON consentements(visiteur_id, type_contact, id DESC);

CREATE TABLE IF NOT EXISTS historique_actions (
  id BIGSERIAL PRIMARY KEY,
  utilisateur_id BIGINT REFERENCES utilisateurs(id),
  action VARCHAR(60) NOT NULL,
  entite VARCHAR(30),
  entite_id BIGINT,
  details JSONB,
  ip VARCHAR(60),
  date_action TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE VIEW v_consentements_actuels AS
SELECT DISTINCT ON (visiteur_id, type_contact) visiteur_id, type_contact, accorde, date_autorisation, source
FROM consentements ORDER BY visiteur_id, type_contact, id DESC;

-- Membres du Centre EDEN : une personne est membre si date_adhesion est renseignée.
ALTER TABLE visiteurs ADD COLUMN IF NOT EXISTS date_adhesion DATE;
CREATE INDEX IF NOT EXISTS visiteurs_adhesion_idx ON visiteurs(date_adhesion) WHERE date_adhesion IS NOT NULL;
