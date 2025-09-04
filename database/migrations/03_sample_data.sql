-- =============================================================================
-- TROC APP - DONNÉES D'EXEMPLE
-- Description: Données de test pour développement et démonstration
-- =============================================================================

-- Note: Ces données sont à des fins de test uniquement
-- Ne pas exécuter en production

-- =============================================================================
-- UTILISATEURS D'EXEMPLE
-- =============================================================================

-- Insérer des profils d'exemple (en supposant que les utilisateurs auth existent)
INSERT INTO profiles (
    id, username, full_name, avatar_url, phone, location, bio, credits, rating, total_exchanges, is_verified
) VALUES
(
    '11111111-1111-1111-1111-111111111111',
    'amadou_diallo',
    'Amadou Diallo',
    'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&h=200&fit=crop&crop=face&auto=format&q=80',
    '+221 70 123 45 67',
    'Dakar, Sénégal',
    'Passionné de technologie et d''échanges durables. Toujours à la recherche de bons plans et de produits de qualité.',
    150,
    4.8,
    12,
    true
),
(
    '22222222-2222-2222-2222-222222222222',
    'fatou_ndiaye',
    'Fatou Ndiaye',
    'https://images.unsplash.com/photo-1494790108755-2616b612b6c3?w=200&h=200&fit=crop&crop=face&auto=format&q=80',
    '+221 77 987 65 43',
    'Thiès, Sénégal',
    'Étudiante en marketing digital. J''adore découvrir de nouveaux produits et faire de belles trouvailles.',
    200,
    4.9,
    8,
    true
),
(
    '33333333-3333-3333-3333-333333333333',
    'ousmane_ba',
    'Ousmane Ba',
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop&crop=face&auto=format&q=80',
    '+221 76 555 44 33',
    'Saint-Louis, Sénégal',
    'Entrepreneur dans l''import-export. Spécialisé dans l''électronique et les gadgets tech.',
    75,
    4.6,
    15,
    false
);

-- =============================================================================
-- PRODUITS D'EXEMPLE
-- =============================================================================

INSERT INTO products (
    id, user_id, title, description, category, estimated_value, condition, status, location, desired_product, images, tags
) VALUES
(
    '44444444-4444-4444-4444-444444444444',
    '11111111-1111-1111-1111-111111111111',
    'iPhone 13 Pro 128GB',
    'iPhone 13 Pro en excellent état, couleur Bleu Alpin. Aucune rayure, toujours eu une coque et un verre trempé. Vendu avec chargeur Lightning et coque officielle Apple.',
    'electronics',
    450000,
    'very_good',
    'available',
    'Dakar, Plateau',
    'MacBook Air M1 ou équivalent',
    ARRAY[
        'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=300&h=200&fit=crop&crop=center&auto=format&q=80',
        'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=300&h=200&fit=crop&crop=center&auto=format&q=80'
    ],
    ARRAY['smartphone', 'apple', 'ios', 'téléphone']
),
(
    '55555555-5555-5555-5555-555555555555',
    '22222222-2222-2222-2222-222222222222',
    'MacBook Air M1 256GB',
    'MacBook Air M1 puce Apple, 8GB RAM, 256GB SSD. Parfait pour étudiants et professionnels. Très peu utilisé, comme neuf. Livré avec chargeur original et housse de protection.',
    'electronics',
    650000,
    'very_good',
    'available',
    'Thiès Centre',
    'iPhone récent + différence en liquide',
    ARRAY[
        'https://images.unsplash.com/photo-1541807084-5c52b6b3adef?w=300&h=200&fit=crop&crop=center&auto=format&q=80',
        'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=300&h=200&fit=crop&crop=center&auto=format&q=80'
    ],
    ARRAY['ordinateur', 'laptop', 'apple', 'macbook', 'étudiant']
),
(
    '66666666-6666-6666-6666-666666666666',
    '33333333-3333-3333-3333-333333333333',
    'AirPods Pro 2ème génération',
    'AirPods Pro dernière génération, neufs sous blister. Jamais déballés, reçus en double lors d''un achat groupé. Réduction de bruit active, autonomie 6h.',
    'electronics',
    120000,
    'new',
    'available',
    'Saint-Louis',
    'Casque audio filaire haut de gamme',
    ARRAY[
        'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?w=300&h=200&fit=crop&crop=center&auto=format&q=80'
    ],
    ARRAY['écouteurs', 'apple', 'bluetooth', 'sans-fil', 'neuf']
),
(
    '77777777-7777-7777-7777-777777777777',
    '11111111-1111-1111-1111-111111111111',
    'Vélo VTT Trek 29"',
    'VTT Trek 29 pouces, cadre aluminium, freins à disque hydrauliques. Parfait état, révision complète effectuée. Idéal pour balades et randonnées.',
    'sports_leisure',
    180000,
    'good',
    'negotiating',
    'Dakar, Almadies',
    'Trottinette électrique ou vélo électrique',
    ARRAY[
        'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=300&h=200&fit=crop&crop=center&auto=format&q=80',
        'https://images.unsplash.com/photo-1571068316344-75bc76f77890?w=300&h=200&fit=crop&crop=center&auto=format&q=80'
    ],
    ARRAY['vélo', 'vtt', 'sport', 'randonnée', 'trek']
);

-- =============================================================================
-- ÉCHANGES D'EXEMPLE
-- =============================================================================

INSERT INTO exchanges (
    id, product_id, requester_id, owner_id, status, offered_description, message, credits_spent
) VALUES
(
    '88888888-8888-8888-8888-888888888888',
    '44444444-4444-4444-4444-444444444444',
    '22222222-2222-2222-2222-222222222222',
    '11111111-1111-1111-1111-111111111111',
    'pending',
    'MacBook Air M1 256GB en excellent état + 50000 FCFA',
    'Bonjour ! Je suis très intéressée par votre iPhone 13 Pro. Je vous propose mon MacBook Air M1 + une différence en liquide. Qu''en pensez-vous ?',
    10
),
(
    '99999999-9999-9999-9999-999999999999',
    '77777777-7777-7777-7777-777777777777',
    '33333333-3333-3333-3333-333333333333',
    '11111111-1111-1111-1111-111111111111',
    'in_progress',
    'Trottinette électrique Xiaomi Mi Scooter',
    'Salut ! Ton VTT m''intéresse beaucoup. J''ai une trottinette électrique quasi-neuve à proposer en échange.',
    10
);

-- =============================================================================
-- MESSAGES D'EXEMPLE
-- =============================================================================

INSERT INTO messages (
    id, exchange_id, sender_id, content, type
) VALUES
(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '88888888-8888-8888-8888-888888888888',
    '22222222-2222-2222-2222-222222222222',
    'Bonjour ! Je suis très intéressée par votre iPhone 13 Pro. Je vous propose mon MacBook Air M1 + une différence en liquide. Qu''en pensez-vous ?',
    'text'
),
(
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    '88888888-8888-8888-8888-888888888888',
    '11111111-1111-1111-1111-111111111111',
    'Bonjour Fatou ! Votre proposition m''intéresse. Pouvez-vous m''envoyer quelques photos de votre MacBook ?',
    'text'
),
(
    'cccccccc-cccc-cccc-cccc-cccccccccccc',
    '99999999-9999-9999-9999-999999999999',
    '33333333-3333-3333-3333-333333333333',
    'Salut ! Ton VTT m''intéresse beaucoup. J''ai une trottinette électrique quasi-neuve à proposer en échange.',
    'text'
),
(
    'dddddddd-dddd-dddd-dddd-dddddddddddd',
    '99999999-9999-9999-9999-999999999999',
    '11111111-1111-1111-1111-111111111111',
    'Excellent ! Quelle est l''autonomie de ta trottinette ? Et l''état général ?',
    'text'
);

-- =============================================================================
-- TRANSACTIONS DE CRÉDITS D'EXEMPLE
-- =============================================================================

INSERT INTO credit_transactions (
    id, user_id, amount, type, description, balance_after, payment_method
) VALUES
(
    'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
    '11111111-1111-1111-1111-111111111111',
    50,
    'bonus',
    'Crédits de bienvenue',
    50,
    NULL
),
(
    'ffffffff-ffff-ffff-ffff-ffffffffffff',
    '11111111-1111-1111-1111-111111111111',
    150,
    'purchase',
    'Achat de crédits - Pack Standard',
    200,
    'orange_money'
),
(
    'gggggggg-gggg-gggg-gggg-gggggggggggg',
    '11111111-1111-1111-1111-111111111111',
    -10,
    'spend',
    'Accès contact pour échange',
    190,
    NULL
),
(
    'hhhhhhhh-hhhh-hhhh-hhhh-hhhhhhhhhhhh',
    '22222222-2222-2222-2222-222222222222',
    200,
    'purchase',
    'Achat de crédits - Pack Premium',
    250,
    'wave'
);

-- =============================================================================
-- FAVORIS D'EXEMPLE
-- =============================================================================

INSERT INTO favorites (user_id, product_id) VALUES
('22222222-2222-2222-2222-222222222222', '44444444-4444-4444-4444-444444444444'),
('33333333-3333-3333-3333-333333333333', '55555555-5555-5555-5555-555555555555'),
('11111111-1111-1111-1111-111111111111', '66666666-6666-6666-6666-666666666666');

-- =============================================================================
-- ÉVALUATIONS D'EXEMPLE
-- =============================================================================

-- Note: Ces évaluations nécessitent des échanges complétés
-- À adapter selon vos besoins de test

-- =============================================================================
-- NOTIFICATIONS D'EXEMPLE
-- =============================================================================

INSERT INTO notifications (
    user_id, title, message, type, data
) VALUES
(
    '11111111-1111-1111-1111-111111111111',
    'Nouvelle demande d''échange',
    'Fatou Ndiaye souhaite échanger avec vous pour votre iPhone 13 Pro',
    'exchange_request',
    '{"exchange_id": "88888888-8888-8888-8888-888888888888", "product_id": "44444444-4444-4444-4444-444444444444"}'
),
(
    '22222222-2222-2222-2222-222222222222',
    'Nouveau produit correspondant',
    'Un nouveau MacBook Air correspond à votre recherche sauvegardée',
    'product_match',
    '{"product_id": "55555555-5555-5555-5555-555555555555"}'
);

-- =============================================================================
-- RECHERCHES SAUVEGARDÉES D'EXEMPLE
-- =============================================================================

INSERT INTO saved_searches (
    user_id, name, query_params, is_alert_enabled
) VALUES
(
    '22222222-2222-2222-2222-222222222222',
    'MacBook pas cher',
    '{"query": "macbook", "category": "electronics", "max_value": 600000}',
    true
),
(
    '33333333-3333-3333-3333-333333333333',
    'Smartphones haut de gamme',
    '{"category": "electronics", "query": "iphone samsung", "min_value": 200000}',
    true
);

-- =============================================================================
-- NOTIFICATIONS WHATSAPP D'EXEMPLE
-- =============================================================================

INSERT INTO whatsapp_notifications (
    user_id, category, whatsapp_number, is_enabled
) VALUES
(
    '11111111-1111-1111-1111-111111111111',
    'electronics',
    '+221 70 123 45 67',
    true
),
(
    '22222222-2222-2222-2222-222222222222',
    'clothing',
    '+221 77 987 65 43',
    true
),
(
    '33333333-3333-3333-3333-333333333333',
    'electronics',
    '+221 76 555 44 33',
    false
);

-- =============================================================================
-- DEMANDES DE PRODUITS D'EXEMPLE
-- =============================================================================

INSERT INTO product_requests (
    user_id, title, description, category, max_price, urgency, exchange_offer, exchange_description, credits_spent
) VALUES
(
    '22222222-2222-2222-2222-222222222222',
    'PlayStation 5 neuve ou occasion',
    'Recherche PlayStation 5 en bon état, de préférence avec manettes supplémentaires et quelques jeux inclus.',
    'electronics',
    400000,
    'medium',
    'MacBook Air M1 + différence cash',
    'MacBook Air M1 256GB en excellent état, peut ajouter 100k FCFA en liquide si nécessaire',
    10
),
(
    '33333333-3333-3333-3333-333333333333',
    'Vélo électrique urbain',
    'Cherche vélo électrique pour déplacements en ville, autonomie minimum 40km.',
    'vehicles',
    300000,
    'low',
    'VTT Trek + accessoires vélo',
    'VTT Trek 29" en bon état + casque + antivol + équipements de sécurité',
    5
);

-- =============================================================================
-- MISE À JOUR DES COMPTEURS
-- =============================================================================

-- Mettre à jour les compteurs de vues et favoris
UPDATE products SET 
    views_count = FLOOR(RANDOM() * 100) + 50,
    favorites_count = (SELECT COUNT(*) FROM favorites WHERE product_id = products.id);

-- Mettre à jour les notes utilisateurs (basé sur les évaluations)
UPDATE profiles SET 
    rating = CASE 
        WHEN id = '11111111-1111-1111-1111-111111111111' THEN 4.8
        WHEN id = '22222222-2222-2222-2222-222222222222' THEN 4.9
        WHEN id = '33333333-3333-3333-3333-333333333333' THEN 4.6
        ELSE rating
    END;