-- =============================================================================
-- TROC APP - POLITIQUES DE SÉCURITÉ (ROW LEVEL SECURITY)
-- Description: Politiques RLS pour sécuriser l'accès aux données
-- =============================================================================

-- Activer RLS sur toutes les tables sensibles
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE exchanges ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE credit_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_searches ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_requests ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- POLITIQUES POUR LA TABLE PROFILES
-- =============================================================================

-- Les utilisateurs peuvent voir tous les profils publics
CREATE POLICY "Profils publics visibles par tous" ON profiles
    FOR SELECT USING (true);

-- Les utilisateurs peuvent modifier seulement leur propre profil
CREATE POLICY "Modifier son propre profil" ON profiles
    FOR UPDATE USING (auth.uid() = id);

-- Les utilisateurs peuvent insérer seulement leur propre profil
CREATE POLICY "Créer son propre profil" ON profiles
    FOR INSERT WITH CHECK (auth.uid() = id);

-- =============================================================================
-- POLITIQUES POUR LA TABLE PRODUCTS
-- =============================================================================

-- Tout le monde peut voir les produits disponibles
CREATE POLICY "Produits disponibles visibles par tous" ON products
    FOR SELECT USING (
        status IN ('available', 'negotiating', 'exchanged') OR 
        user_id = auth.uid()
    );

-- Les utilisateurs peuvent créer leurs propres produits
CREATE POLICY "Créer ses propres produits" ON products
    FOR INSERT WITH CHECK (user_id = auth.uid());

-- Les utilisateurs peuvent modifier seulement leurs propres produits
CREATE POLICY "Modifier ses propres produits" ON products
    FOR UPDATE USING (user_id = auth.uid());

-- Les utilisateurs peuvent supprimer seulement leurs propres produits
CREATE POLICY "Supprimer ses propres produits" ON products
    FOR DELETE USING (user_id = auth.uid());

-- =============================================================================
-- POLITIQUES POUR LA TABLE EXCHANGES
-- =============================================================================

-- Les utilisateurs peuvent voir les échanges où ils sont impliqués
CREATE POLICY "Voir ses échanges" ON exchanges
    FOR SELECT USING (
        requester_id = auth.uid() OR 
        owner_id = auth.uid()
    );

-- Les utilisateurs peuvent créer des échanges (en tant que demandeur)
CREATE POLICY "Créer des demandes d'échange" ON exchanges
    FOR INSERT WITH CHECK (requester_id = auth.uid());

-- Les utilisateurs peuvent modifier les échanges où ils sont impliqués
CREATE POLICY "Modifier ses échanges" ON exchanges
    FOR UPDATE USING (
        requester_id = auth.uid() OR 
        owner_id = auth.uid()
    );

-- =============================================================================
-- POLITIQUES POUR LA TABLE MESSAGES
-- =============================================================================

-- Les utilisateurs peuvent voir les messages des échanges où ils participent
CREATE POLICY "Voir messages de ses échanges" ON messages
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM exchanges 
            WHERE exchanges.id = messages.exchange_id 
            AND (exchanges.requester_id = auth.uid() OR exchanges.owner_id = auth.uid())
        )
    );

-- Les utilisateurs peuvent envoyer des messages dans leurs échanges
CREATE POLICY "Envoyer des messages" ON messages
    FOR INSERT WITH CHECK (
        sender_id = auth.uid() AND
        EXISTS (
            SELECT 1 FROM exchanges 
            WHERE exchanges.id = exchange_id 
            AND (exchanges.requester_id = auth.uid() OR exchanges.owner_id = auth.uid())
        )
    );

-- Les utilisateurs peuvent modifier leurs propres messages
CREATE POLICY "Modifier ses propres messages" ON messages
    FOR UPDATE USING (sender_id = auth.uid());

-- =============================================================================
-- POLITIQUES POUR LA TABLE CREDIT_TRANSACTIONS
-- =============================================================================

-- Les utilisateurs peuvent voir seulement leurs propres transactions
CREATE POLICY "Voir ses propres transactions" ON credit_transactions
    FOR SELECT USING (user_id = auth.uid());

-- Seules les fonctions système peuvent créer des transactions
-- (pas de politique INSERT pour les utilisateurs normaux)

-- =============================================================================
-- POLITIQUES POUR LA TABLE FAVORITES
-- =============================================================================

-- Les utilisateurs peuvent voir seulement leurs propres favoris
CREATE POLICY "Voir ses propres favoris" ON favorites
    FOR SELECT USING (user_id = auth.uid());

-- Les utilisateurs peuvent ajouter/supprimer leurs propres favoris
CREATE POLICY "Gérer ses favoris" ON favorites
    FOR ALL USING (user_id = auth.uid());

-- =============================================================================
-- POLITIQUES POUR LA TABLE RATINGS
-- =============================================================================

-- Les utilisateurs peuvent voir les évaluations des échanges où ils participent
-- et toutes les évaluations publiques (non anonymes)
CREATE POLICY "Voir les évaluations" ON ratings
    FOR SELECT USING (
        is_anonymous = false OR
        rater_id = auth.uid() OR
        rated_user_id = auth.uid() OR
        EXISTS (
            SELECT 1 FROM exchanges 
            WHERE exchanges.id = ratings.exchange_id 
            AND (exchanges.requester_id = auth.uid() OR exchanges.owner_id = auth.uid())
        )
    );

-- Les utilisateurs peuvent créer des évaluations pour leurs échanges
CREATE POLICY "Créer des évaluations" ON ratings
    FOR INSERT WITH CHECK (
        rater_id = auth.uid() AND
        EXISTS (
            SELECT 1 FROM exchanges 
            WHERE exchanges.id = exchange_id 
            AND (exchanges.requester_id = auth.uid() OR exchanges.owner_id = auth.uid())
            AND exchanges.status = 'completed'
        )
    );

-- =============================================================================
-- POLITIQUES POUR LA TABLE NOTIFICATIONS
-- =============================================================================

-- Les utilisateurs peuvent voir seulement leurs propres notifications
CREATE POLICY "Voir ses notifications" ON notifications
    FOR SELECT USING (user_id = auth.uid());

-- Les utilisateurs peuvent modifier leurs propres notifications (marquer comme lu)
CREATE POLICY "Modifier ses notifications" ON notifications
    FOR UPDATE USING (user_id = auth.uid());

-- Les utilisateurs peuvent supprimer leurs propres notifications
CREATE POLICY "Supprimer ses notifications" ON notifications
    FOR DELETE USING (user_id = auth.uid());

-- =============================================================================
-- POLITIQUES POUR LA TABLE SAVED_SEARCHES
-- =============================================================================

-- Les utilisateurs peuvent gérer seulement leurs propres recherches sauvegardées
CREATE POLICY "Gérer ses recherches sauvegardées" ON saved_searches
    FOR ALL USING (user_id = auth.uid());

-- =============================================================================
-- POLITIQUES POUR LA TABLE REPORTS
-- =============================================================================

-- Les utilisateurs peuvent voir seulement leurs propres signalements
CREATE POLICY "Voir ses signalements" ON reports
    FOR SELECT USING (reporter_id = auth.uid());

-- Les utilisateurs peuvent créer des signalements
CREATE POLICY "Créer des signalements" ON reports
    FOR INSERT WITH CHECK (reporter_id = auth.uid());

-- =============================================================================
-- POLITIQUES POUR LA TABLE WHATSAPP_NOTIFICATIONS
-- =============================================================================

-- Les utilisateurs peuvent gérer seulement leurs propres notifications WhatsApp
CREATE POLICY "Gérer ses notifications WhatsApp" ON whatsapp_notifications
    FOR ALL USING (user_id = auth.uid());

-- =============================================================================
-- POLITIQUES POUR LA TABLE PRODUCT_REQUESTS
-- =============================================================================

-- Tout le monde peut voir les demandes de produits actives
CREATE POLICY "Voir les demandes de produits" ON product_requests
    FOR SELECT USING (
        status = 'active' OR 
        user_id = auth.uid()
    );

-- Les utilisateurs peuvent créer leurs propres demandes
CREATE POLICY "Créer ses demandes" ON product_requests
    FOR INSERT WITH CHECK (user_id = auth.uid());

-- Les utilisateurs peuvent modifier seulement leurs propres demandes
CREATE POLICY "Modifier ses demandes" ON product_requests
    FOR UPDATE USING (user_id = auth.uid());

-- Les utilisateurs peuvent supprimer seulement leurs propres demandes
CREATE POLICY "Supprimer ses demandes" ON product_requests
    FOR DELETE USING (user_id = auth.uid());

-- =============================================================================
-- POLITIQUES SPÉCIALES POUR LES ADMINISTRATEURS
-- =============================================================================

-- Créer un rôle administrateur
-- Note: À exécuter manuellement dans l'interface Supabase
-- CREATE ROLE troc_admin;

-- Politique pour les administrateurs (accès complet en lecture)
CREATE POLICY "Accès admin en lecture" ON reports
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.id IN (
                -- Liste des IDs des administrateurs
                -- À remplacer par les vrais IDs
                'admin-uuid-1'::uuid,
                'admin-uuid-2'::uuid
            )
        )
    );

-- =============================================================================
-- FONCTIONS HELPER POUR LA SÉCURITÉ
-- =============================================================================

-- Fonction pour vérifier si l'utilisateur est administrateur
CREATE OR REPLACE FUNCTION is_admin(user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
    -- Logique pour vérifier si l'utilisateur est admin
    -- À personnaliser selon vos besoins
    RETURN user_id IN (
        SELECT unnest(ARRAY[
            -- IDs des administrateurs
            'admin-uuid-1'::uuid,
            'admin-uuid-2'::uuid
        ])
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Fonction pour vérifier si l'utilisateur peut accéder à un échange
CREATE OR REPLACE FUNCTION can_access_exchange(exchange_id UUID, user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM exchanges 
        WHERE id = exchange_id 
        AND (requester_id = user_id OR owner_id = user_id)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- INDEX POUR OPTIMISER LES POLITIQUES RLS
-- =============================================================================

-- Index pour optimiser les vérifications d'appartenance
CREATE INDEX idx_profiles_auth_uid ON profiles(id) WHERE id = auth.uid();
CREATE INDEX idx_products_user_auth ON products(user_id) WHERE user_id = auth.uid();
CREATE INDEX idx_exchanges_participants ON exchanges(requester_id, owner_id);
CREATE INDEX idx_messages_exchange_participants ON messages(exchange_id, sender_id);

-- =============================================================================
-- POLITIQUES POUR LES VUES PUBLIQUES (LECTURE SEULE)
-- =============================================================================

-- Vue publique des statistiques des utilisateurs (sans données sensibles)
CREATE VIEW public_user_stats AS
SELECT 
    id,
    username,
    full_name,
    avatar_url,
    location,
    rating,
    total_exchanges,
    is_verified,
    created_at
FROM profiles
WHERE auth.uid() IS NOT NULL; -- Accessible seulement aux utilisateurs connectés

-- Vue publique des produits avec informations du vendeur
CREATE VIEW public_products AS
SELECT 
    p.id,
    p.title,
    p.description,
    p.category,
    p.estimated_value,
    p.condition,
    p.location,
    p.images,
    p.views_count,
    p.favorites_count,
    p.created_at,
    pr.username,
    pr.full_name,
    pr.avatar_url,
    pr.rating
FROM products p
JOIN profiles pr ON p.user_id = pr.id
WHERE p.status = 'available';

-- Pas besoin de RLS sur les vues car elles filtrent déjà les données