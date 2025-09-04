# TROC API Documentation

## Vue d'ensemble

Cette documentation décrit l'API backend pour l'application TROC basée sur Supabase.

## Base URL
```
https://your-project-ref.supabase.co/rest/v1/
```

## Authentification

Toutes les requêtes nécessitent un token d'authentification dans les headers :

```http
Authorization: Bearer <your-access-token>
apikey: <your-supabase-anon-key>
```

## Endpoints Principaux

### 🔐 Authentification

#### POST /auth/v1/signup
```json
{
  "email": "user@example.com",
  "password": "password123",
  "data": {
    "username": "mon_username",
    "full_name": "Mon Nom Complet"
  }
}
```

#### POST /auth/v1/token?grant_type=password
```json
{
  "email": "user@example.com", 
  "password": "password123"
}
```

### 👤 Profils Utilisateurs

#### GET /profiles
Récupère tous les profils publics

#### GET /profiles?id=eq.{user_id}
Récupère un profil spécifique

#### PATCH /profiles?id=eq.{user_id}
```json
{
  "full_name": "Nouveau nom",
  "bio": "Nouvelle bio",
  "location": "Nouvelle ville"
}
```

### 📦 Produits

#### GET /products
Récupère tous les produits disponibles

**Paramètres de filtrage :**
- `category=eq.electronics`
- `estimated_value=gte.100000`
- `status=eq.available`
- `location=ilike.*Dakar*`

#### GET /products?id=eq.{product_id}
Récupère un produit spécifique

#### POST /products
```json
{
  "title": "iPhone 13 Pro",
  "description": "Description détaillée",
  "category": "electronics",
  "estimated_value": 450000,
  "condition": "very_good",
  "location": "Dakar",
  "desired_product": "MacBook Air",
  "images": ["url1", "url2"]
}
```

#### PATCH /products?id=eq.{product_id}
Mettre à jour un produit (seulement le propriétaire)

#### DELETE /products?id=eq.{product_id}  
Supprimer un produit (seulement le propriétaire)

### 🔄 Échanges

#### GET /exchanges
Récupère les échanges de l'utilisateur connecté

#### POST /exchanges
```json
{
  "product_id": "product-uuid",
  "offered_description": "Ce que je propose",
  "message": "Message initial"
}
```

#### PATCH /exchanges?id=eq.{exchange_id}
```json
{
  "status": "accepted"
}
```

### 💬 Messages

#### GET /messages?exchange_id=eq.{exchange_id}
Récupère les messages d'un échange

#### POST /messages
```json
{
  "exchange_id": "exchange-uuid",
  "content": "Contenu du message",
  "type": "text"
}
```

### 💳 Crédits

#### GET /credit_transactions
Historique des transactions de l'utilisateur

#### POST /rpc/update_user_credits
```json
{
  "p_user_id": "user-uuid",
  "p_amount": 100,
  "p_type": "purchase",
  "p_description": "Achat de crédits"
}
```

### ⭐ Favoris

#### GET /favorites
Favoris de l'utilisateur connecté

#### POST /favorites
```json
{
  "product_id": "product-uuid"
}
```

#### DELETE /favorites?user_id=eq.{user_id}&product_id=eq.{product_id}

### 🔍 Recherches Sauvegardées

#### GET /saved_searches
Recherches sauvegardées de l'utilisateur

#### POST /saved_searches
```json
{
  "name": "Ma recherche",
  "query_params": {
    "category": "electronics",
    "max_value": 500000
  },
  "is_alert_enabled": true
}
```

### 📱 Notifications WhatsApp

#### GET /whatsapp_notifications
Configuration WhatsApp de l'utilisateur

#### POST /whatsapp_notifications
```json
{
  "category": "electronics",
  "whatsapp_number": "+221 70 123 45 67",
  "is_enabled": true
}
```

### 🔍 Demandes de Produits

#### GET /product_requests
Toutes les demandes actives

#### POST /product_requests
```json
{
  "title": "Recherche iPhone",
  "description": "iPhone 13 ou plus récent",
  "category": "electronics",
  "max_price": 500000,
  "urgency": "medium",
  "exchange_offer": "MacBook Air M1",
  "exchange_description": "En excellent état"
}
```

## Fonctions RPC Disponibles

### update_user_credits(p_user_id, p_amount, p_type, p_description)
Met à jour les crédits d'un utilisateur

### calculate_user_rating(p_user_id) 
Calcule la note moyenne d'un utilisateur

### increment_product_views(p_product_id, p_user_id)
Incrémente le compteur de vues d'un produit

### search_products(p_query, p_category, p_min_value, p_max_value, p_condition, p_location, p_user_id, p_limit, p_offset)
Recherche avancée de produits

## Codes d'erreur

- `400` - Requête malformée
- `401` - Non authentifié  
- `403` - Non autorisé
- `404` - Ressource non trouvée
- `409` - Conflit (ex: username déjà pris)
- `422` - Données invalides
- `500` - Erreur serveur

## Pagination

Pour les listes, utilisez les headers :
```http
Range: 0-9
```

La réponse inclura :
```http
Content-Range: 0-9/50
```

## Filtres et Tri

### Opérateurs disponibles :
- `eq` - égal
- `neq` - différent  
- `gt` - supérieur
- `gte` - supérieur ou égal
- `lt` - inférieur
- `lte` - inférieur ou égal
- `like` - contient (sensible à la casse)
- `ilike` - contient (insensible à la casse)
- `in` - dans la liste

### Exemples :
```http
GET /products?category=eq.electronics&estimated_value=gte.100000
GET /products?title=ilike.*iphone*&order=created_at.desc
```

## WebSocket (Temps réel)

Pour les messages en temps réel :

```javascript
const supabase = createClient(url, key)
const channel = supabase
  .channel('messages')
  .on('postgres_changes', 
    { event: 'INSERT', schema: 'public', table: 'messages' },
    payload => console.log('Nouveau message:', payload.new)
  )
  .subscribe()
```

## Upload d'images

### POST /storage/v1/object/products/{filename}
```http
Content-Type: image/jpeg
Authorization: Bearer <token>

[binary image data]
```

Réponse :
```json
{
  "Key": "products/image.jpg",
  "url": "https://storage-url/products/image.jpg"
}
```