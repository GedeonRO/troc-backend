-- =============================================================================
-- TROC APP - SCHÉMA COMPLET DE BASE DE DONNÉES
-- Version: 1.0
-- Description: Schéma complet pour l'application de troc avec système de crédits
-- =============================================================================

-- Extensions nécessaires
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- ENUMS (Types personnalisés)
-- =============================================================================

-- Statut des produits
CREATE TYPE product_status AS ENUM (
    'draft',
    'available', 
    'negotiating',
    'exchanged',
    'withdrawn'
);

-- Condition des produits
CREATE TYPE product_condition AS ENUM (
    'new',
    'very_good',
    'good',
    'acceptable'
);

-- Catégories de produits
CREATE TYPE product_category AS ENUM (
    'electronics',
    'clothing',
    'home_garden',
    'sports_leisure',
    'books_media',
    'vehicles',
    'services',
    'other'
);

-- Statut des échanges
CREATE TYPE exchange_status AS ENUM (
    'pending',
    'accepted',
    'in_progress',
    'completed',
    'cancelled',
    'disputed'
);

-- Types de transactions de crédits
CREATE TYPE credit_transaction_type AS ENUM (
    'purchase',
    'spend',
    'refund',
    'bonus',
    'penalty'
);

-- Types de messages
CREATE TYPE message_type AS ENUM (
    'text',
    'image',
    'offer',
    'system'
);

-- Types de notifications
CREATE TYPE notification_type AS ENUM (
    'new_message',
    'exchange_request',
    'exchange_accepted',
    'exchange_completed',
    'product_match',
    'credit_low',
    'system'
);

-- Méthodes de paiement
CREATE TYPE payment_method AS ENUM (
    'orange_money',
    'mtn_money',
    'moov_money',
    'wave',
    'visa',
    'mastercard',
    'paypal'
);

-- =============================================================================
-- TABLE PRINCIPALE : UTILISATEURS
-- =============================================================================

CREATE TABLE profiles (
    id UUID REFERENCES auth.users(id) PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    full_name VARCHAR(100),
    avatar_url TEXT,
    phone VARCHAR(20),
    location VARCHAR(100),
    bio TEXT,
    credits INTEGER DEFAULT 0 CHECK (credits >= 0),
    rating DECIMAL(2,1) DEFAULT 0.0 CHECK (rating >= 0 AND rating <= 5),
    total_exchanges INTEGER DEFAULT 0,
    is_verified BOOLEAN DEFAULT FALSE,
    is_premium BOOLEAN DEFAULT FALSE,
    premium_expires_at TIMESTAMP WITH TIME ZONE,
    languages TEXT[] DEFAULT ARRAY['fr'],
    timezone VARCHAR(50) DEFAULT 'UTC',
    last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour optimiser les recherches
CREATE INDEX idx_profiles_username ON profiles(username);
CREATE INDEX idx_profiles_location ON profiles(location);
CREATE INDEX idx_profiles_rating ON profiles(rating);
CREATE INDEX idx_profiles_last_seen ON profiles(last_seen);

-- =============================================================================
-- TABLE : PRODUITS
-- =============================================================================

CREATE TABLE products (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    category product_category NOT NULL,
    estimated_value INTEGER CHECK (estimated_value >= 0),
    condition product_condition NOT NULL,
    status product_status DEFAULT 'draft',
    location VARCHAR(100),
    desired_product TEXT, -- Ce que l'utilisateur recherche en échange
    images TEXT[] DEFAULT '{}', -- URLs des images
    tags TEXT[] DEFAULT '{}', -- Tags pour la recherche
    views_count INTEGER DEFAULT 0,
    favorites_count INTEGER DEFAULT 0,
    is_featured BOOLEAN DEFAULT FALSE,
    featured_until TIMESTAMP WITH TIME ZONE,
    coordinates POINT, -- Coordonnées GPS pour la géolocalisation
    published_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour optimiser les recherches de produits
CREATE INDEX idx_products_user_id ON products(user_id);
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_status ON products(status);
CREATE INDEX idx_products_location ON products(location);
CREATE INDEX idx_products_estimated_value ON products(estimated_value);
CREATE INDEX idx_products_created_at ON products(created_at DESC);
CREATE INDEX idx_products_featured ON products(is_featured, featured_until);
CREATE INDEX idx_products_search ON products USING gin(to_tsvector('french', title || ' ' || description));

-- =============================================================================
-- TABLE : ÉCHANGES
-- =============================================================================

CREATE TABLE exchanges (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    product_id UUID REFERENCES products(id) ON DELETE CASCADE NOT NULL,
    requester_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    owner_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    status exchange_status DEFAULT 'pending',
    offered_product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    offered_description TEXT, -- Description de ce qui est offert
    message TEXT, -- Message initial de la demande
    credits_spent INTEGER DEFAULT 10, -- Crédits dépensés pour initier l'échange
    rating_from_owner INTEGER CHECK (rating_from_owner >= 1 AND rating_from_owner <= 5),
    rating_from_requester INTEGER CHECK (rating_from_requester >= 1 AND rating_from_requester <= 5),
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour les échanges
CREATE INDEX idx_exchanges_product_id ON exchanges(product_id);
CREATE INDEX idx_exchanges_requester_id ON exchanges(requester_id);
CREATE INDEX idx_exchanges_owner_id ON exchanges(owner_id);
CREATE INDEX idx_exchanges_status ON exchanges(status);
CREATE INDEX idx_exchanges_created_at ON exchanges(created_at DESC);

-- =============================================================================
-- TABLE : MESSAGES
-- =============================================================================

CREATE TABLE messages (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    exchange_id UUID REFERENCES exchanges(id) ON DELETE CASCADE NOT NULL,
    sender_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    content TEXT NOT NULL,
    type message_type DEFAULT 'text',
    image_url TEXT,
    offer_data JSONB, -- Données structurées pour les offres
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour la messagerie
CREATE INDEX idx_messages_exchange_id ON messages(exchange_id, created_at DESC);
CREATE INDEX idx_messages_sender_id ON messages(sender_id);
CREATE INDEX idx_messages_unread ON messages(is_read) WHERE is_read = FALSE;

-- =============================================================================
-- TABLE : TRANSACTIONS DE CRÉDITS
-- =============================================================================

CREATE TABLE credit_transactions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    amount INTEGER NOT NULL, -- Positif pour gains, négatif pour dépenses
    type credit_transaction_type NOT NULL,
    description TEXT,
    exchange_id UUID REFERENCES exchanges(id) ON DELETE SET NULL,
    payment_transaction_id VARCHAR(100), -- ID de transaction du système de paiement
    payment_method payment_method,
    balance_after INTEGER NOT NULL, -- Solde après transaction
    metadata JSONB, -- Métadonnées additionnelles
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour les transactions
CREATE INDEX idx_credit_transactions_user_id ON credit_transactions(user_id, created_at DESC);
CREATE INDEX idx_credit_transactions_type ON credit_transactions(type);
CREATE INDEX idx_credit_transactions_payment ON credit_transactions(payment_transaction_id);

-- =============================================================================
-- TABLE : FAVORIS
-- =============================================================================

CREATE TABLE favorites (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    product_id UUID REFERENCES products(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(user_id, product_id)
);

-- Index pour les favoris
CREATE INDEX idx_favorites_user_id ON favorites(user_id, created_at DESC);
CREATE INDEX idx_favorites_product_id ON favorites(product_id);

-- =============================================================================
-- TABLE : ÉVALUATIONS
-- =============================================================================

CREATE TABLE ratings (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    exchange_id UUID REFERENCES exchanges(id) ON DELETE CASCADE NOT NULL,
    rated_user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    rater_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    is_anonymous BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(exchange_id, rater_id)
);

-- Index pour les évaluations
CREATE INDEX idx_ratings_rated_user ON ratings(rated_user_id);
CREATE INDEX idx_ratings_rater ON ratings(rater_id);
CREATE INDEX idx_ratings_exchange ON ratings(exchange_id);

-- =============================================================================
-- TABLE : NOTIFICATIONS
-- =============================================================================

CREATE TABLE notifications (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    type notification_type NOT NULL,
    data JSONB, -- Données additionnelles (IDs, liens, etc.)
    is_read BOOLEAN DEFAULT FALSE,
    is_push_sent BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour les notifications
CREATE INDEX idx_notifications_user_id ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications(is_read) WHERE is_read = FALSE;
CREATE INDEX idx_notifications_type ON notifications(type);

-- =============================================================================
-- TABLE : RECHERCHES SAUVEGARDÉES
-- =============================================================================

CREATE TABLE saved_searches (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    name VARCHAR(100) NOT NULL,
    query_params JSONB NOT NULL, -- Paramètres de recherche sérialisés
    is_alert_enabled BOOLEAN DEFAULT TRUE,
    last_notified TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour les recherches sauvegardées
CREATE INDEX idx_saved_searches_user_id ON saved_searches(user_id);
CREATE INDEX idx_saved_searches_alerts ON saved_searches(is_alert_enabled) WHERE is_alert_enabled = TRUE;

-- =============================================================================
-- TABLE : SIGNALEMENTS
-- =============================================================================

CREATE TABLE reports (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    reporter_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    reported_user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    reported_product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    reported_message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
    reason VARCHAR(100) NOT NULL,
    description TEXT,
    status VARCHAR(20) DEFAULT 'pending', -- pending, reviewed, resolved, dismissed
    moderator_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    reviewed_at TIMESTAMP WITH TIME ZONE,
    
    CHECK (
        (reported_user_id IS NOT NULL)::int + 
        (reported_product_id IS NOT NULL)::int + 
        (reported_message_id IS NOT NULL)::int = 1
    )
);

-- Index pour les signalements
CREATE INDEX idx_reports_status ON reports(status);
CREATE INDEX idx_reports_created_at ON reports(created_at DESC);

-- =============================================================================
-- TABLE : NOTIFICATIONS WHATSAPP
-- =============================================================================

CREATE TABLE whatsapp_notifications (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    category product_category NOT NULL,
    whatsapp_number VARCHAR(20) NOT NULL,
    is_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    UNIQUE(user_id, category)
);

-- Index pour les notifications WhatsApp
CREATE INDEX idx_whatsapp_notifications_user_id ON whatsapp_notifications(user_id);
CREATE INDEX idx_whatsapp_notifications_enabled ON whatsapp_notifications(is_enabled, category) WHERE is_enabled = TRUE;

-- =============================================================================
-- TABLE : DEMANDES DE PRODUITS
-- =============================================================================

CREATE TABLE product_requests (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    category product_category NOT NULL,
    max_price INTEGER,
    urgency VARCHAR(10) DEFAULT 'medium' CHECK (urgency IN ('low', 'medium', 'high')),
    exchange_offer VARCHAR(200) NOT NULL, -- Ce que l'utilisateur propose
    exchange_description TEXT,
    credits_spent INTEGER NOT NULL DEFAULT 10,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'fulfilled', 'expired', 'cancelled')),
    expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '30 days'),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour les demandes de produits
CREATE INDEX idx_product_requests_user_id ON product_requests(user_id);
CREATE INDEX idx_product_requests_category ON product_requests(category);
CREATE INDEX idx_product_requests_status ON product_requests(status);
CREATE INDEX idx_product_requests_urgency ON product_requests(urgency);
CREATE INDEX idx_product_requests_created_at ON product_requests(created_at DESC);