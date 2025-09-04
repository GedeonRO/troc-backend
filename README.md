# TROC Backend API

Backend Express TypeScript pour l'application TROC avec intégration Supabase.

## 🚀 Démarrage rapide

### 1. Installation des dépendances
```bash
npm install
```

### 2. Configuration de l'environnement
```bash
cp .env.example .env
# Configurer les variables dans .env
```

### 3. Configuration de la base de données
1. Créer un projet Supabase
2. Exécuter les scripts SQL dans l'ordre :
   - `database/schema/00_schema_complete.sql`
   - `database/functions/01_triggers_and_functions.sql`
   - `database/policies/02_row_level_security.sql`
   - `database/migrations/03_sample_data.sql` (optionnel)

### 4. Démarrage du serveur
```bash
# Développement
npm run dev

# Production
npm run build
npm start
```

## 📊 APIs disponibles

### 🔐 Authentification (`/api/auth`)
- `POST /signup` - Inscription
- `POST /login` - Connexion
- `POST /logout` - Déconnexion
- `POST /refresh` - Rafraîchir le token
- `GET /me` - Utilisateur actuel

### 👤 Profils (`/api/profiles`)
- `GET /me` - Mon profil
- `PATCH /me` - Modifier mon profil
- `GET /` - Liste des profils publics
- `GET /:id` - Profil par ID
- `GET /:id/products` - Produits d'un utilisateur

### 📦 Produits (`/api/products`)
- `GET /` - Liste des produits (publique)
- `GET /:id` - Détails d'un produit
- `POST /` - Créer un produit
- `PATCH /:id` - Modifier un produit
- `DELETE /:id` - Supprimer un produit
- `POST /:id/favorite` - Ajouter/retirer des favoris
- `POST /search` - Recherche avancée

### 🔍 Demandes de produits (`/api/product-requests`)
- `GET /` - Liste des demandes actives
- `GET /:id` - Détails d'une demande
- `POST /` - Créer une demande (coûte des crédits)
- `PATCH /:id` - Modifier une demande
- `DELETE /:id` - Annuler une demande

### 💳 Crédits (`/api/credits`)
- `GET /balance` - Solde actuel
- `GET /history` - Historique des transactions
- `POST /purchase` - Acheter des crédits
- `POST /spend` - Dépenser des crédits
- `GET /packages` - Packages disponibles

## 🛠️ Scripts disponibles

```bash
# Développement
npm run dev          # Serveur en mode watch
npm run start:dev    # Alternative avec tsx

# Production
npm run build        # Compiler TypeScript
npm start           # Démarrer le serveur

# Tests et qualité
npm test            # Exécuter les tests
npm run lint        # Vérifier le code
npm run format      # Formater le code

# Base de données
npm run db:generate-types  # Générer types Supabase
```

## 🏗️ Architecture

```
src/
├── config/          # Configuration (DB, logs)
├── controllers/     # Contrôleurs des routes
├── middleware/      # Middlewares (auth, erreurs)
├── routes/          # Définition des routes
├── services/        # Services métier
├── types/           # Types TypeScript
├── utils/           # Utilitaires
└── index.ts         # Point d'entrée
```

## 🔐 Sécurité

- **Authentification** : JWT via Supabase Auth
- **Autorisation** : Row Level Security (RLS)
- **Validation** : express-validator
- **Rate limiting** : Limitation par IP
- **Headers sécurisés** : Helmet.js

## 📝 Variables d'environnement requises

```bash
# Base
NODE_ENV=development
PORT=3000

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-key

# JWT
JWT_SECRET=your-jwt-secret

# CORS
CORS_ORIGIN=http://localhost:3000,http://localhost:5173
```

## 📊 Fonctionnalités principales

### ✅ Implémentées
- ✅ Authentification complète (signup, login, logout)
- ✅ Gestion des profils utilisateurs
- ✅ CRUD complet des produits avec recherche
- ✅ Système de demandes de produits avec coût en crédits
- ✅ Gestion complète des crédits (achat, dépense, historique)
- ✅ Système de favoris
- ✅ Validation et gestion d'erreurs
- ✅ Logging et monitoring

### 🚧 En cours/À venir
- 🔄 Système d'échanges entre utilisateurs
- 🔄 Messagerie temps réel (WebSocket)
- 🔄 Notifications push
- 🔄 Upload d'images
- 🔄 Intégration paiements Mobile Money
- 🔄 Webhooks

## 🗃️ Base de données

Le schéma complet est disponible dans `database/schema/00_schema_complete.sql` et inclut :

- **13 tables principales** : profiles, products, exchanges, messages, etc.
- **Types personnalisés** : Enums pour catégories, statuts, conditions
- **Fonctions métier** : Gestion automatique des crédits, calculs de notes
- **Triggers** : Mise à jour automatique des timestamps et compteurs
- **Politiques RLS** : Sécurité au niveau des lignes

## 🔧 Développement

### Structure des commits
```bash
git commit -m "feat: nouvelle fonctionnalité"
git commit -m "fix: correction de bug"
git commit -m "docs: mise à jour documentation"
```

### Tests
```bash
npm test              # Tous les tests
npm run test:watch    # Mode watch
```

## 🚀 Déploiement

### Développement
```bash
npm run dev
```

### Production
```bash
npm run build
npm start
```

## 📞 Support

- **Documentation API** : `/api/docs`
- **Health Check** : `/api/health`
- **Logs** : Dossier `./logs/`

---

**Version** : 1.0.0  
**Licence** : MIT