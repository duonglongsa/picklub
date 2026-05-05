-- ============================================================
-- Seed: Club Members
-- Adds initial club members via auth.users + auth.identities.
-- The trigger handle_new_user auto-creates profiles in public.profiles.
-- Default password: 'Pickleball@2024'
-- ============================================================

DO $$
DECLARE
    _now TIMESTAMPTZ := now();
    _users JSONB := '[
        {"name": "Đỗ Mạnh Hà",      "email": "domanhha@mbbank.com.vn"},
        {"name": "Đoàn Việt Sơn",    "email": "sondv1@mbbank.com.vn"},
        {"name": "Nguyễn Huy Vương", "email": "vuongnh1@mbbank.com.vn"},
        {"name": "Nguyễn Bắc Việt",  "email": "vietnb2@mbbank.com.vn"},
        {"name": "Lê Dương Long",    "email": "duonglongl@mbbank.com.vn"},
        {"name": "Trần Minh Phúc",   "email": "phuctm@mbbank.com.vn"},
        {"name": "Vũ Xuân Năm",      "email": "namvx1@mbbank.com.vn"},
        {"name": "Vũ Văn Sự",        "email": "vuvansu@mbbank.com.vn"},
        {"name": "Đỗ Xuân Linh",     "email": "linhdx@mbbank.com.vn"}
    ]';
    _user JSONB;
    _uid UUID;
BEGIN
    FOR _user IN SELECT * FROM jsonb_array_elements(_users)
    LOOP
        _uid := gen_random_uuid();

        -- Insert into auth.users
        -- Token columns must be empty strings (not NULL) for GoTrue compatibility
        INSERT INTO auth.users (
            id,
            instance_id,
            role,
            aud,
            email,
            raw_app_meta_data,
            raw_user_meta_data,
            is_super_admin,
            encrypted_password,
            created_at,
            updated_at,
            last_sign_in_at,
            email_confirmed_at,
            confirmation_sent_at,
            confirmation_token,
            recovery_token,
            email_change_token_new,
            email_change
        ) VALUES (
            _uid,
            '00000000-0000-0000-0000-000000000000',
            'authenticated',
            'authenticated',
            _user->>'email',
            '{"provider":"email","providers":["email"]}'::jsonb,
            jsonb_build_object('full_name', _user->>'name'),
            FALSE,
            crypt('Pickleball@2024', gen_salt('bf')),
            _now,
            _now,
            _now,
            _now,
            _now,
            '',
            '',
            '',
            ''
        );

        -- Insert into auth.identities
        INSERT INTO auth.identities (
            id,
            provider_id,
            user_id,
            identity_data,
            provider,
            last_sign_in_at,
            created_at,
            updated_at
        ) VALUES (
            _uid,
            _user->>'email',
            _uid,
            jsonb_build_object('sub', _uid::text, 'email', _user->>'email'),
            'email',
            _now,
            _now,
            _now
        );

    END LOOP;
END $$;
