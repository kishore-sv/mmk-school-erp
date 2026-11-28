CREATE TABLE IF NOT EXISTS "school_portal_login_counters" (
  "school_id" uuid PRIMARY KEY NOT NULL REFERENCES "schools"("id") ON DELETE CASCADE,
  "next_number" integer DEFAULT 1 NOT NULL
);

DO $$
DECLARE
  school_rec RECORD;
  acct_rec RECORD;
  seq integer;
  new_username text;
  matches_new_format boolean;
  parsed_seq integer;
BEGIN
  FOR school_rec IN SELECT id, school_code FROM schools LOOP
    seq := 1;
    FOR acct_rec IN
      SELECT kind, account_id, provisioned_at, login_username
      FROM (
        SELECT
          'student'::text AS kind,
          sa.id AS account_id,
          sa.provisioned_at,
          sa.login_username
        FROM student_accounts sa
        WHERE sa.school_id = school_rec.id
        UNION ALL
        SELECT
          'parent'::text AS kind,
          pa.id AS account_id,
          pa.provisioned_at,
          pa.login_username
        FROM parent_accounts pa
        WHERE pa.school_id = school_rec.id
      ) accounts
      ORDER BY provisioned_at ASC, login_username ASC
    LOOP
      matches_new_format := acct_rec.login_username ~ (
        '^' || regexp_replace(upper(school_rec.school_code), '([.^$*+?(){}\[\]|\\-])', '\\\1', 'g') || '-[0-9]{6}$'
      );

      IF matches_new_format THEN
        parsed_seq := substring(acct_rec.login_username from '-([0-9]{6})$')::integer;
        IF parsed_seq >= seq THEN
          seq := parsed_seq + 1;
        END IF;
        CONTINUE;
      END IF;

      new_username := upper(school_rec.school_code) || '-' || lpad(seq::text, 6, '0');

      IF acct_rec.kind = 'student' THEN
        UPDATE student_accounts SET login_username = new_username, updated_at = NOW()
        WHERE id = acct_rec.account_id;
      ELSE
        UPDATE parent_accounts SET login_username = new_username, updated_at = NOW()
        WHERE id = acct_rec.account_id;
      END IF;

      seq := seq + 1;
    END LOOP;

    INSERT INTO school_portal_login_counters (school_id, next_number)
    VALUES (school_rec.id, GREATEST(seq, 1))
    ON CONFLICT (school_id) DO UPDATE SET next_number = GREATEST(school_portal_login_counters.next_number, EXCLUDED.next_number);
  END LOOP;
END $$;