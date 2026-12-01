"""Configure an isolated existing local PostgreSQL database for Studio Edition.

Uses Python stdlib only and never modifies a database. The site will create
missing tables only after the user runs the main launcher.
"""
from __future__ import annotations

import getpass
import os
import secrets
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
DOTENV = ROOT / '.env'


def main():
    if DOTENV.exists():
        data = DOTENV.read_text(encoding='utf-8-sig')
        for line in data.splitlines():
            if line.startswith('DATABASE_URL='):
                url = line.partition('=')[2]
                if 'green_code_academy_studio' not in url and 'academy_studio' not in url:
                    raise SystemExit('ERROR: existing .env does not point to an isolated Studio database. Check it manually.')
        print('.env exists: preserved without changing any secrets.')
        return
    print('Green Code Academy Studio — own PostgreSQL database, separate from the current site.')
    print('First create database green_code_academy_studio in pgAdmin using template0.')
    host = input('PostgreSQL host [127.0.0.1]: ').strip() or '127.0.0.1'
    port = input('PostgreSQL port [5432]: ').strip() or '5432'
    if not port.isdecimal() or not (1 <= int(port) <= 65535):
        raise SystemExit('ERROR: invalid TCP port')
    db = input('Isolated database name [green_code_academy_studio]: ').strip() or 'green_code_academy_studio'
    if db != 'green_code_academy_studio':
        raise SystemExit('ERROR: to avoid touching other projects, use green_code_academy_studio only')
    username = input('PostgreSQL user [academy_studio]: ').strip() or 'academy_studio'
    if not (username.replace('_', '').isalnum() and len(username) <= 63):
        raise SystemExit('ERROR: invalid database username')
    password = getpass.getpass('PostgreSQL password (hidden): ')
    if not password:
        raise SystemExit('ERROR: password cannot be empty')
    raw_url = (f"postgresql+psycopg://{quote(username, safe='')}:{quote(password, safe='')}"
               f"@{host}:{port}/{db}")
    text = '\n'.join([
        '# Green Code Academy Studio — private local file; never upload to Git.',
        f'SECRET_KEY={secrets.token_urlsafe(48)}',
        'APP_ENV=development',
        f'DATABASE_URL={raw_url}',
        'PUBLIC_BASE_URL=http://127.0.0.1:5000',
        'SESSION_COOKIE_SECURE=false',
        'REQUIRE_ADMIN_MFA=false',
        'UPLOAD_ANTIVIRUS_REQUIRED=false',
        'REQUIRE_EMAIL_VERIFICATION=false',
        'FLASK_DEBUG=0',
        '',
    ])
    fd = os.open(DOTENV, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as fp:
        fp.write(text)
    print('Created separate local .env. Secrets were not printed.')


if __name__ == '__main__':
    main()
