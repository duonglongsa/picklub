-- ============================================================
-- Seed: Add member huyendtm1@mbbank.com.vn
-- Default password: 'Pickleball@2024'
-- ============================================================

DO $$
DECLARE
    _now TIMESTAMPTZ := now();
    _uid UUID := gen_random_uuid();
    _email TEXT := 'huyendtm1@mbbank.com.vn';
    _name TEXT := 'Đỗ Thị Minh Huyền';
BEGIN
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
        _email,
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('full_name', _name),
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
        _email,
        _uid,
        jsonb_build_object('sub', _uid::text, 'email', _email),
        'email',
        _now,
        _now,
        _now
    );
END $$;
