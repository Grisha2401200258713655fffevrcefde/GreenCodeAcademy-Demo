"""Create local private configuration for PostgreSQL without printing passwords.

Stdlib only: safe to run before pip install. Existing .env is never overwritten.
"""
import base64
import os
import secrets
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ENV = ROOT / '.env'


def main():
    if ENV.exists():
        content = ENV.read_text(encoding='utf-8-sig')
        values = dict(line.split('=', 1) for line in content.splitlines()
                      if '=' in line and not line.lstrip().startswith('#'))
        if not values.get('DATABASE_URL', '').startswith(('postgresql://', 'postgresql+psycopg://')) or '/academy_studio_db' not in values.get('DATABASE_URL', ''):
            raise SystemExit('ERROR: Existing .env does not use PostgreSQL. Configure DATABASE_URL before launch.')
        if not values.get('POSTGRES_PASSWORD'):
            raise SystemExit('ERROR: Existing .env lacks POSTGRES_PASSWORD for local Docker PostgreSQL.')
        print('Isolated Studio PostgreSQL settings already exist. No secrets overwritten.')
        return
    key = secrets.token_urlsafe(48)
    dbpass = secrets.token_hex(26)
    mfa_key = base64.urlsafe_b64encode(os.urandom(32)).decode('ascii')
    lines = [
        '# Private local settings, never upload to GitHub.',
        f'SECRET_KEY={key}',
        f'MFA_ENCRYPTION_KEY={mfa_key}',
        'APP_ENV=development',
        'POSTGRES_USER=academy_studio',
        f'POSTGRES_PASSWORD={dbpass}',
        'POSTGRES_DB=academy_studio_db',
        'POSTGRES_PORT=5440',
        f'DATABASE_URL=postgresql+psycopg://academy_studio:{dbpass}@127.0.0.1:5440/academy_studio_db',
        'PUBLIC_BASE_URL=http://127.0.0.1:5000',
        'SESSION_COOKIE_SECURE=false',
        'FLASK_DEBUG=0',
        'REQUIRE_ADMIN_MFA=false',
        'UPLOAD_ANTIVIRUS_REQUIRED=false',
        'REQUIRE_EMAIL_VERIFICATION=false',
        'MAIL_USERNAME=',
        'MAIL_PASSWORD=',
        'CONTACT_RECIPIENT=',
        '',
    ]
    fd = os.open(ENV, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as handle:
        handle.write('\n'.join(lines))
    print('Created private PostgreSQL configuration in .env with random secrets.')


if __name__ == '__main__':
    main()
