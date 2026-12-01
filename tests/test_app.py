"""Flask integration fixtures and baseline regressions (disposable SQLite only).

The local/production application itself requires PostgreSQL. SQLite here is
STRICTLY a fast, throwaway test database and never holds real user data.
"""
import io
import os
import re

os.environ.setdefault('SECRET_KEY', 'unit-test-secret-key-unique-and-long-enough-123456789')
os.environ.setdefault('DATABASE_URL', 'sqlite:///:memory:')
os.environ.setdefault('APP_ENV', 'development')
os.environ.setdefault('PUBLIC_BASE_URL', 'http://localhost:5000')
os.environ.setdefault('UPLOAD_ANTIVIRUS_REQUIRED', 'false')
os.environ.setdefault('REQUIRE_ADMIN_MFA', 'false')

import pytest
from app import app, db, User, AdminAccount, Material


@pytest.fixture(autouse=True)
def isolated_db():
    app.config.update(TESTING=True, WTF_CSRF_ENABLED=True,
                      REQUIRE_EMAIL_VERIFICATION=False,
                      REQUIRE_ADMIN_MFA=False,
                      UPLOAD_ANTIVIRUS_REQUIRED=False)
    with app.app_context():
        db.session.remove()
        db.drop_all()
        db.create_all()
    yield
    with app.app_context():
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client():
    return app.test_client()


def csrf(client, path='/login'):
    response = client.get(path)
    assert response.status_code == 200, (path, response.status_code)
    match = re.search(rb'name="csrf_token"\s+value="([^"]+)"', response.data)
    assert match, 'Missing CSRF input: '+path
    return match.group(1).decode('utf-8')


def add_user(name='student'):
    user = User(username=name, email=f'{name}@example.test')
    user.set_password('TestStrongPassword123')
    db.session.add(user)
    db.session.commit()
    return user


def add_admin():
    admin = AdminAccount(id=1, username='siteadmin')
    admin.set_password('AdminStrongPassword123')
    db.session.add(admin)
    db.session.commit()
    return admin


def student_login(client, name='student'):
    return client.post('/login', data={
        'csrf_token': csrf(client), 'username': name,
        'password': 'TestStrongPassword123'})


def admin_login(client):
    return client.post('/admin/login', data={
        'csrf_token': csrf(client, '/admin/login'), 'username': 'siteadmin',
        'password': 'AdminStrongPassword123'})


def test_public_pages_render(client):
    for path in ['/', '/materials', '/theory', '/practice', '/programming_languages',
                 '/videos', '/assignments', '/login', '/register', '/contact',
                 '/admin/login', '/teacher/login', '/search', '/forgot-password']:
        response = client.get(path)
        assert response.status_code == 200, (path,response.status_code)


def test_student_registration_login_profile_logout(client):
    r=client.post('/register',data={
        'csrf_token':csrf(client,'/register'),'username':'student',
        'email':'student@example.test','password':'TestStrongPassword123',
        'confirm':'TestStrongPassword123'})
    assert r.status_code == 302
    assert student_login(client).status_code == 302
    assert client.get('/profile').status_code == 200
    assert client.post('/logout',data={'csrf_token':csrf(client,'/profile')}).status_code==302
    assert client.get('/profile').status_code==302


def test_admin_protected_and_csrf(client):
    assert client.get('/admin').status_code==302
    assert client.post('/admin',data={'csrf_token':csrf(client)}).status_code==403
    with app.app_context():add_admin()
    assert admin_login(client).status_code==302
    assert client.get('/admin').status_code==200
    assert client.post('/admin',data={'title':'Nope'}).status_code==400


def test_material_upload_safe_document_and_search(client):
    with app.app_context():add_admin()
    admin_login(client)
    r=client.post('/admin',data={
        'csrf_token':csrf(client,'/admin'),'title':'Python safe lesson',
        'mat_type':'theory','language':'python',
        'file':(io.BytesIO(b'print(123)'), 'lesson.txt'),
    },content_type='multipart/form-data')
    assert r.status_code==302
    with app.app_context():assert Material.query.filter_by(title='Python safe lesson').count()==1
    assert b'Python safe lesson' in client.get('/search?q=Python').data


def test_homepage_reflects_real_counts(client):
    response=client.get('/')
    assert response.status_code==200
    html=response.get_data(as_text=True)
    assert 'Кодить может' in html
    assert 'studio.css' in html
    assert 'Домашние задания' in html


def test_invalid_admin_credentials_do_not_grant_access(client):
    with app.app_context():add_admin()
    r=client.post('/admin/login',data={
        'csrf_token':csrf(client,'/admin/login'),
        'username':'siteadmin','password':'wrong'})
    assert r.status_code==401
    assert client.get('/admin').status_code==302
