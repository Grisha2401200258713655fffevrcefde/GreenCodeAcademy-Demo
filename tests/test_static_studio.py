"""Dependency-light quality checks, suitable for offline build environments."""
import ast
import re
from pathlib import Path
from zipfile import ZipFile

from jinja2 import Environment, FileSystemLoader

ROOT=Path(__file__).resolve().parents[1]
TEMPLATES=ROOT/'templates'


def test_python_sources_parse():
    for name in ['app.py', 'academy_features.py', 'config.py', 'security_features.py',
                 'scripts/configure_existing_postgres.py', 'scripts/check_pg_connection.py',
                 'scripts/windows_bootstrap.py']:
        ast.parse((ROOT/name).read_text(encoding='utf-8'))


def test_jinja_templates_compile():
    env=Environment(loader=FileSystemLoader(str(TEMPLATES)))
    for path in TEMPLATES.glob('*.html'):
        env.get_template(path.name)
    assert len(list(TEMPLATES.glob('*.html'))) >= 30


def test_static_route_links_exist():
    endpoints=set()
    for filename in ['app.py','academy_features.py']:
        tree=ast.parse((ROOT/filename).read_text())
        for node in ast.walk(tree):
            if isinstance(node,ast.FunctionDef) and any(
                isinstance(d,ast.Call) and isinstance(d.func,ast.Attribute) and d.func.attr=='route'
                for d in node.decorator_list):
                endpoints.add(node.name)
    for template in TEMPLATES.glob('*.html'):
        for e in re.findall(r'url_for\([\'\"]([\w]+)[\'\"]',template.read_text(encoding='utf-8')):
            assert e=='static' or e in endpoints, (template.name,e)


def test_bootstrap_is_vendored_for_offline_use():
    assert (ROOT/'static/vendor/bootstrap.min.css').stat().st_size>100_000
    assert (ROOT/'static/vendor/bootstrap.bundle.min.js').stat().st_size>50_000
    assert (ROOT/'static/studio.css').stat().st_size>5_000
    base=(TEMPLATES/'base.html').read_text(encoding='utf-8')
    assert 'vendor/bootstrap.min.css' in base
    assert 'vendor/bootstrap.bundle.min.js' in base


def test_studio_database_is_isolated():
    a=(ROOT/'scripts/check_pg_connection.py').read_text(encoding='utf-8')
    b=(ROOT/'scripts/configure_existing_postgres.py').read_text(encoding='utf-8')
    assert 'green_code_academy_studio' in a and 'academy_studio_db' in a
    assert "if db != 'green_code_academy_studio'" in b
    assert 'sqlite:///' not in (ROOT/'start_local_windows.bat').read_text(encoding='utf-8')


def test_user_supplied_russian_documents_present():
    docs=list((ROOT/'material to site').rglob('*.docx'))
    assert len(docs)>=190
    for path in docs:
        with ZipFile(path) as z:
            assert 'word/document.xml' in z.namelist()


def test_secrets_and_databases_absent_from_source_tree():
    for name in ['.env','academy.db','academy_preview.db']:
        assert not (ROOT/name).exists()
    assert (ROOT/'.env.example').exists()
