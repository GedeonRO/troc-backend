-- =============================================================================
-- TROC APP - FONCTIONS ET TRIGGERS
-- Description: Fonctions métier et triggers pour l'automatisation
-- =============================================================================

-- =============================================================================
-- FONCTION : Mise à jour du timestamp updated_at
-- =============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Application du trigger sur toutes les tables pertinentes
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_exchanges_updated_at BEFORE UPDATE ON exchanges
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_saved_searches_updated_at BEFORE UPDATE ON saved_searches
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_whatsapp_notifications_updated_at BEFORE UPDATE ON whatsapp_notifications
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_product_requests_updated_at BEFORE UPDATE ON product_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================================================
-- FONCTION : Gestion des crédits utilisateur
-- =============================================================================

CREATE OR REPLACE FUNCTION update_user_credits(
    p_user_id UUID,
    p_amount INTEGER,
    p_type credit_transaction_type,
    p_description TEXT DEFAULT NULL,
    p_exchange_id UUID DEFAULT NULL,
    p_payment_transaction_id VARCHAR(100) DEFAULT NULL,
    p_payment_method payment_method DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    current_balance INTEGER;
    new_balance INTEGER;
BEGIN
    -- Récupérer le solde actuel
    SELECT credits INTO current_balance FROM profiles WHERE id = p_user_id;
    
    IF current_balance IS NULL THEN
        RAISE EXCEPTION 'Utilisateur non trouvé';
    END IF;
    
    -- Calculer le nouveau solde
    new_balance := current_balance + p_amount;
    
    -- Vérifier que le solde ne devient pas négatif
    IF new_balance < 0 THEN
        RAISE EXCEPTION 'Solde insuffisant';
    END IF;
    
    -- Mettre à jour le solde utilisateur
    UPDATE profiles SET credits = new_balance WHERE id = p_user_id;
    
    -- Enregistrer la transaction
    INSERT INTO credit_transactions (
        user_id, amount, type, description, exchange_id, 
        payment_transaction_id, payment_method, balance_after
    ) VALUES (
        p_user_id, p_amount, p_type, p_description, p_exchange_id,
        p_payment_transaction_id, p_payment_method, new_balance
    );
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- FONCTION : Calcul de la note moyenne d'un utilisateur
-- =============================================================================

CREATE OR REPLACE FUNCTION calculate_user_rating(p_user_id UUID)
RETURNS DECIMAL(2,1) AS $$
DECLARE
    avg_rating DECIMAL(2,1);
BEGIN
    SELECT ROUND(AVG(rating)::numeric, 1) INTO avg_rating
    FROM ratings 
    WHERE rated_user_id = p_user_id;
    
    RETURN COALESCE(avg_rating, 0.0);
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- TRIGGER : Mise à jour automatique de la note utilisateur
-- =============================================================================

CREATE OR REPLACE FUNCTION update_user_rating_trigger()
RETURNS TRIGGER AS $$
BEGIN
    -- Mettre à jour la note de l'utilisateur évalué
    UPDATE profiles 
    SET rating = calculate_user_rating(NEW.rated_user_id)
    WHERE id = NEW.rated_user_id;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_user_rating_on_new_rating
    AFTER INSERT ON ratings
    FOR EACH ROW EXECUTE FUNCTION update_user_rating_trigger();

-- =============================================================================
-- FONCTION : Compteur de vues des produits
-- =============================================================================

CREATE OR REPLACE FUNCTION increment_product_views(p_product_id UUID, p_user_id UUID DEFAULT NULL)
RETURNS BOOLEAN AS $$
DECLARE
    product_owner UUID;
BEGIN
    -- Récupérer le propriétaire du produit
    SELECT user_id INTO product_owner FROM products WHERE id = p_product_id;
    
    -- Ne pas compter les vues du propriétaire sur son propre produit
    IF product_owner = p_user_id THEN
        RETURN FALSE;
    END IF;
    
    -- Incrémenter le compteur de vues
    UPDATE products 
    SET views_count = views_count + 1 
    WHERE id = p_product_id;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- FONCTION : Compteur de favoris
-- =============================================================================

CREATE OR REPLACE FUNCTION update_favorites_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE products 
        SET favorites_count = favorites_count + 1 
        WHERE id = NEW.product_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE products 
        SET favorites_count = favorites_count - 1 
        WHERE id = OLD.product_id;
        RETURN OLD;
    END IF;
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_favorites_count_on_insert
    AFTER INSERT ON favorites
    FOR EACH ROW EXECUTE FUNCTION update_favorites_count();

CREATE TRIGGER update_favorites_count_on_delete
    AFTER DELETE ON favorites
    FOR EACH ROW EXECUTE FUNCTION update_favorites_count();

-- =============================================================================
-- FONCTION : Recherche de produits avec filtres
-- =============================================================================

CREATE OR REPLACE FUNCTION search_products(
    p_query TEXT DEFAULT NULL,
    p_category product_category DEFAULT NULL,
    p_min_value INTEGER DEFAULT NULL,
    p_max_value INTEGER DEFAULT NULL,
    p_condition product_condition DEFAULT NULL,
    p_location TEXT DEFAULT NULL,
    p_user_id UUID DEFAULT NULL,
    p_limit INTEGER DEFAULT 20,
    p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
    id UUID,
    title VARCHAR(200),
    description TEXT,
    category product_category,
    estimated_value INTEGER,
    condition product_condition,
    location VARCHAR(100),
    images TEXT[],
    views_count INTEGER,
    favorites_count INTEGER,
    created_at TIMESTAMP WITH TIME ZONE,
    user_name VARCHAR(100),
    user_rating DECIMAL(2,1),
    is_favorited BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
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
        pr.full_name as user_name,
        pr.rating as user_rating,
        (f.id IS NOT NULL) as is_favorited
    FROM products p
    JOIN profiles pr ON p.user_id = pr.id
    LEFT JOIN favorites f ON (p.id = f.product_id AND f.user_id = p_user_id)
    WHERE 
        p.status = 'available'
        AND (p_query IS NULL OR to_tsvector('french', p.title || ' ' || p.description) @@ plainto_tsquery('french', p_query))
        AND (p_category IS NULL OR p.category = p_category)
        AND (p_min_value IS NULL OR p.estimated_value >= p_min_value)
        AND (p_max_value IS NULL OR p.estimated_value <= p_max_value)
        AND (p_condition IS NULL OR p.condition = p_condition)
        AND (p_location IS NULL OR p.location ILIKE '%' || p_location || '%')
    ORDER BY p.is_featured DESC, p.created_at DESC
    LIMIT p_limit OFFSET p_offset;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- FONCTION : Création d'un profil utilisateur lors de l'inscription
-- =============================================================================

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO profiles (id, username, full_name, credits)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'username', 'user_' || substring(NEW.id::text, 1, 8)),
        COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
        50 -- Crédits de bienvenue
    );
    
    -- Créer une transaction de crédits de bienvenue
    INSERT INTO credit_transactions (user_id, amount, type, description, balance_after)
    VALUES (NEW.id, 50, 'bonus', 'Crédits de bienvenue', 50);
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger pour créer automatiquement le profil lors de l'inscription
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- =============================================================================
-- FONCTION : Notifications automatiques
-- =============================================================================

CREATE OR REPLACE FUNCTION create_notification(
    p_user_id UUID,
    p_title VARCHAR(200),
    p_message TEXT,
    p_type notification_type,
    p_data JSONB DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    notification_id UUID;
BEGIN
    INSERT INTO notifications (user_id, title, message, type, data)
    VALUES (p_user_id, p_title, p_message, p_type, p_data)
    RETURNING id INTO notification_id;
    
    -- Ici on pourrait ajouter la logique pour envoyer une notification push
    
    RETURN notification_id;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- FONCTION : Vérifier les alertes de recherche sauvegardées
-- =============================================================================

CREATE OR REPLACE FUNCTION check_saved_searches_alerts(p_product_id UUID)
RETURNS VOID AS $$
DECLARE
    product_record RECORD;
    search_record RECORD;
BEGIN
    -- Récupérer les informations du produit
    SELECT * INTO product_record FROM products WHERE id = p_product_id;
    
    -- Parcourir toutes les recherches sauvegardées avec alertes activées
    FOR search_record IN 
        SELECT ss.*, p.id as user_id 
        FROM saved_searches ss
        JOIN profiles p ON ss.user_id = p.id
        WHERE ss.is_alert_enabled = TRUE
    LOOP
        -- Vérifier si le produit correspond aux critères de recherche
        -- (Logique simplifiée - à affiner selon les besoins)
        IF (search_record.query_params->>'category' IS NULL OR 
            search_record.query_params->>'category' = product_record.category::text) THEN
            
            -- Créer une notification
            PERFORM create_notification(
                search_record.user_id,
                'Nouveau produit correspondant',
                'Un nouveau produit "' || product_record.title || '" correspond à votre recherche sauvegardée.',
                'product_match',
                jsonb_build_object('product_id', p_product_id, 'search_id', search_record.id)
            );
            
            -- Mettre à jour la date de dernière notification
            UPDATE saved_searches 
            SET last_notified = NOW() 
            WHERE id = search_record.id;
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Trigger pour vérifier les alertes lors de la publication d'un produit
CREATE OR REPLACE FUNCTION trigger_product_alerts()
RETURNS TRIGGER AS $$
BEGIN
    -- Vérifier seulement si le statut passe à 'available'
    IF NEW.status = 'available' AND (OLD.status IS NULL OR OLD.status != 'available') THEN
        PERFORM check_saved_searches_alerts(NEW.id);
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER product_alerts_trigger
    AFTER INSERT OR UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION trigger_product_alerts();