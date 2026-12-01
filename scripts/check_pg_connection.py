"""Refuse to start Studio on a production or non-isolated database."""
import os
from urllib.parse import urlparse

from dotenv import load_dotenv
load_dotenv()
url = os.getenv('DATABASE_URL', '')
name = urlparse(url.replace('postgresql+psycopg://', 'postgresql://', 1)).path.strip('/')
if name not in ('academy_studio_db', 'green_code_academy_studio'):
    raise SystemExit('SAFETY STOP: use an isolated green_code_academy_studio or academy_studio_db database')

import psycopg
try:
    with psycopg.connect(url.replace('postgresql+psycopg://', 'postgresql://', 1), connect_timeout=6) as conn:
        with conn.cursor() as cur:
            cur.execute('SELECT current_database(), version()')
            db, version = cur.fetchone()
        if db != name:
            raise SystemExit('Database name mismatch; refusing to run')
        print('PostgreSQL connection verified:',db,version.split(' on ')[0])
except psycopg.Error as error:
    raise SystemExit('Cannot connect to isolated PostgreSQL: '+str(error).split('\n')[0]) from None
