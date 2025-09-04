# Instructions d'installation de la base de données

## Ordre d'exécution des scripts

Exécutez ces scripts dans l'ordre suivant dans votre projet Supabase :

### 1. Schéma principal
```sql
-- Exécuter en premier
\i database/schema/00_schema_complete.sql
```

### 2. Fonctions et triggers
```sql
-- Exécuter en deuxième
\i database/functions/01_triggers_and_functions.sql
```

### 3. Politiques de sécurité
```sql
-- Exécuter en troisième
\i database/policies/02_row_level_security.sql
```

### 4. Données d'exemple (optionnel)
```sql
-- Exécuter en dernier (uniquement pour développement)
\i database/migrations/03_sample_data.sql
```

## Instructions Supabase

### Via l'interface SQL Editor :

1. Connectez-vous à votre projet Supabase
2. Allez dans l'onglet "SQL Editor"
3. Copiez et exécutez chaque script dans l'ordre
4. Vérifiez que chaque script s'exécute sans erreur avant de passer au suivant

### Via l'interface Table Editor :

Après exécution des scripts, vous devriez voir ces tables dans l'onglet "Table Editor" :
- `profiles` - Profils utilisateurs
- `products` - Produits à échanger
- `exchanges` - Échanges entre utilisateurs
- `messages` - Messages dans les échanges
- `credit_transactions` - Historique des crédits
- `favorites` - Produits favoris
- `ratings` - Évaluations des utilisateurs
- `notifications` - Notifications système
- `saved_searches` - Recherches sauvegardées
- `reports` - Signalements
- `whatsapp_notifications` - Notifications WhatsApp
- `product_requests` - Demandes de produits

## Configuration supplémentaire

### 1. Variables d'environnement

Ajoutez ces variables dans votre projet Supabase (Settings > API) :

```env
SUPABASE_URL=your-supabase-url
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

### 2. Authentification

Configurez les fournisseurs d'authentification dans Authentication > Settings :
- Email/Password
- SMS (pour vérification téléphone)
- Réseaux sociaux (Google, Facebook, etc.)

### 3. Storage

Créez un bucket "products" pour les images :
1. Allez dans Storage
2. Créez un nouveau bucket "products"
3. Configurez les politiques d'accès appropriées

### 4. Edge Functions (optionnel)

Pour les fonctionnalités avancées comme les paiements Mobile Money :
```bash
supabase functions new handle-payment
supabase functions deploy handle-payment
```

## Vérification de l'installation

Après installation, testez avec ces requêtes :

```sql
-- Vérifier les tables
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public';

-- Vérifier les politiques RLS
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual 
FROM pg_policies WHERE schemaname = 'public';

-- Tester les fonctions
SELECT update_user_credits(
    '11111111-1111-1111-1111-111111111111'::uuid,
    10,
    'bonus',
    'Test de crédits'
);
```

## Notes importantes

- **Sécurité** : Les politiques RLS sont actives sur toutes les tables sensibles
- **Performance** : Les index sont optimisés pour les requêtes fréquentes
- **Données test** : Ne pas exécuter `03_sample_data.sql` en production
- **Backup** : Sauvegardez votre base avant toute modification majeure

## Dépannage

Si vous rencontrez des erreurs :

1. Vérifiez que les extensions PostgreSQL sont activées
2. Assurez-vous que RLS est correctement configuré
3. Vérifiez les permissions des utilisateurs
4. Consultez les logs Supabase pour plus de détails