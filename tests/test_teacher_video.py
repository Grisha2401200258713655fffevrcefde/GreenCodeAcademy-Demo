"""End-to-end regression cases for the teacher/video/PostgreSQL edition."""
import io
import os
import subprocess
import sys
from pathlib import Path

import pytest

os.environ.setdefault('SECRET_KEY', 'unit-test-secret-key-unique-and-long-enough-123456789')
os.environ.setdefault('DATABASE_URL', 'sqlite:///:memory:')  # Disposable tests only
os.environ.setdefault('PUBLIC_BASE_URL', 'http://localhost:5000')

from app import (app, db, TeacherAccount, HomeworkAssignment, HomeworkSubmission,
                 VideoLesson, Material)
from test_app import isolated_db, client, csrf, add_admin, add_user, admin_login, student_login

TEACHER_PASSWORD = 'StrongTeacherPassword123'


def create_teacher(username='teacher1'):
    teacher = TeacherAccount(username=username, display_name=username.title())
    teacher.set_password(TEACHER_PASSWORD)
    db.session.add(teacher)
    db.session.commit()
    return teacher


def teacher_login(client, username='teacher1'):
    return client.post('/teacher/login', data={
        'csrf_token': csrf(client, '/teacher/login'),
        'username': username, 'password': TEACHER_PASSWORD,
    })


def mp4_blob():
    return b'\x00\x00\x00\x18ftypisom\x00\x00\x02\x00isommp41' + b'\x00' * 256


def test_teacher_creation_only_admin_and_teacher_password_login(client):
    assert client.get('/admin/teachers').status_code == 302
    with app.app_context():
        add_admin()
    assert admin_login(client).status_code == 302
    response = client.post('/admin/teachers', data={
        'csrf_token': csrf(client, '/admin/teachers'),
        'username': 'teacher1', 'display_name': 'Преподаватель Python',
        'password': TEACHER_PASSWORD,
    })
    assert response.status_code == 302
    with app.app_context():
        teacher = TeacherAccount.query.filter_by(username='teacher1').one()
        assert teacher.check_password(TEACHER_PASSWORD)
        assert TEACHER_PASSWORD != teacher.password_hash
    assert client.post('/admin/logout', data={'csrf_token': csrf(client, '/admin')}).status_code == 302
    assert teacher_login(client).status_code == 302
    assert client.get('/teacher').status_code == 200
    assert client.get('/admin').status_code == 302
    assert client.post('/admin/teachers', data={'csrf_token': csrf(client, '/teacher')}).status_code == 403


def test_teacher_disabled_revokes_session(client):
    with app.app_context():
        teacher = create_teacher()
        teacher_id = teacher.id
    teacher_login(client)
    assert client.get('/teacher').status_code == 200
    with app.app_context():
        teacher = db.session.get(TeacherAccount, teacher_id)
        teacher.is_active = False
        db.session.commit()
    assert client.get('/teacher').status_code == 302
    assert client.post('/teacher/assignments', data={'csrf_token': csrf(client, '/teacher/login')}).status_code == 403


def test_teacher_assignments_student_submission_and_review(client):
    with app.app_context():
        create_teacher()
        add_user()
    assert teacher_login(client).status_code == 302
    response = client.post('/teacher/assignments', data={
        'csrf_token': csrf(client, '/teacher'),
        'title': 'Напишите калькулятор', 'language': 'python',
        'description': 'Напишите функцию сложения двух чисел на Python.',
    })
    assert response.status_code == 302
    with app.app_context():
        assignment = HomeworkAssignment.query.one()
        aid = assignment.id
    assert client.get('/assignments').status_code == 200
    assert client.post('/teacher/logout', data={'csrf_token': csrf(client, '/teacher')}).status_code == 302
    assert student_login(client).status_code == 302
    assert client.get('/assignments').status_code == 200
    response = client.post(f'/assignment/{aid}', data={
        'csrf_token': csrf(client, f'/assignment/{aid}'),
        'answer': 'def add(a, b):\n    return a + b',
    })
    assert response.status_code == 302
    with app.app_context():
        submission = HomeworkSubmission.query.one()
        sid = submission.id
        assert submission.status == 'submitted'
    another = app.test_client()
    assert teacher_login(another).status_code == 302
    assert another.get('/teacher').status_code == 200
    response = another.post(f'/teacher/submissions/{sid}/review', data={
        'csrf_token': csrf(another, '/teacher'),
        'status': 'graded', 'score': '95', 'feedback': 'Отличная работа!',
    })
    assert response.status_code == 302
    student_page = client.get(f'/assignment/{aid}')
    assert student_page.status_code == 200
    assert '95' in student_page.get_data(as_text=True)
    assert 'Отличная работа!' in student_page.get_data(as_text=True)
    assert client.post(f'/assignment/{aid}', data={
        'csrf_token': csrf(client, f'/assignment/{aid}'), 'answer': 'changed answer',
    }).status_code == 409


def test_teacher_student_homework_file_authorization(client, tmp_path):
    old_path = app.instance_path
    app.instance_path = str(tmp_path)
    try:
        with app.app_context():
            teacher = create_teacher()
            add_user()
            assignment = HomeworkAssignment(teacher_id=teacher.id, title='Отправить код',
                                            language='python', description='Решите задачу на Python.')
            db.session.add(assignment)
            db.session.commit()
            aid = assignment.id
        assert student_login(client).status_code == 302
        response = client.post(f'/assignment/{aid}', data={
            'csrf_token': csrf(client, f'/assignment/{aid}'),
            'answer': 'Код находится в прикреплённом файле',
            'attachment': (io.BytesIO(b'print("hello")\n'), 'my_work.py'),
        }, content_type='multipart/form-data')
        assert response.status_code == 302
        with app.app_context():
            s = HomeworkSubmission.query.one()
            sid = s.id
        file_response = client.get(f'/homework/attachment/{sid}')
        assert file_response.status_code == 200
        assert b'print("hello")' in file_response.data
        guest = app.test_client()
        assert guest.get(f'/homework/attachment/{sid}').status_code == 403
        assert teacher_login(guest).status_code == 302
        assert guest.get(f'/homework/attachment/{sid}').status_code == 200
    finally:
        app.instance_path = old_path


def test_teacher_cannot_edit_another_teacher_assignment(client):
    with app.app_context():
        first = create_teacher('teacher1')
        create_teacher('teacher2')
        assignment = HomeworkAssignment(teacher_id=first.id, title='Protected homework',
                                        language='python', description='Implement an algorithm.')
        db.session.add(assignment)
        db.session.commit()
        aid = assignment.id
    teacher_login(client, 'teacher2')
    assert client.post(f'/teacher/assignments/{aid}/toggle', data={
        'csrf_token': csrf(client, '/teacher'),
    }).status_code == 403
    assert client.post(f'/teacher/assignments/{aid}/edit', data={
        'csrf_token': csrf(client, '/teacher'),
        'title': 'Hacked assignment', 'language': 'python',
        'description': 'Changed by another teacher',
    }).status_code == 403


def test_teacher_material_upload_and_ownership(client):
    with app.app_context():
        create_teacher()
    teacher_login(client)
    response = client.post('/teacher/materials', data={
        'csrf_token': csrf(client, '/teacher'),
        'title': 'Python lesson', 'language': 'python', 'type': 'theory',
        'file': (io.BytesIO(b'Hello Python'), 'lesson.txt'),
    }, content_type='multipart/form-data')
    assert response.status_code == 302
    with app.app_context():
        mat = Material.query.filter_by(title='Python lesson').one()
        mid = mat.id
    assert client.get(f'/material/{mid}').status_code == 200
    assert client.post('/admin', data={'csrf_token': csrf(client, '/teacher')}).status_code == 403
    assert client.post(f'/teacher/materials/{mid}/delete', data={
        'csrf_token': csrf(client, '/teacher')
    }).status_code == 302
    with app.app_context():
        assert db.session.get(Material, mid) is None


def test_video_upload_stream_ranges_edit_visibility_and_deletion(client, tmp_path):
    original_instance = app.instance_path
    app.instance_path = str(tmp_path)
    try:
        with app.app_context():
            add_admin()
        admin_login(client)
        assert client.get('/admin/videos').status_code == 200
        response = client.post('/admin/videos/upload', data={
            'csrf_token': csrf(client, '/admin/videos'),
            'title': 'First lesson video', 'description': 'Introduction to Python',
            'language': 'python',
            'video': (io.BytesIO(mp4_blob()), 'intro.mp4'),
        }, content_type='multipart/form-data')
        assert response.status_code == 302
        with app.app_context():
            v = VideoLesson.query.one()
            vid = v.id
            stored = v.stored_filename
        assert client.get('/videos').status_code == 200
        res = client.get(f'/videos/{vid}/stream')
        assert res.status_code == 200 and res.data == mp4_blob()
        partial = client.get(f'/videos/{vid}/stream', headers={'Range': 'bytes=0-11'})
        assert partial.status_code == 206 and len(partial.data) == 12
        assert client.post(f'/videos/{vid}/edit', data={
            'csrf_token': csrf(client, '/admin/videos'),
            'title': 'Renamed lesson', 'description': 'A new description',
            'language': 'javascript',
        }).status_code == 302
        assert client.post(f'/videos/{vid}/toggle', data={
            'csrf_token': csrf(client, '/admin/videos')
        }).status_code == 302
        guest = app.test_client()
        assert guest.get(f'/videos/{vid}/stream').status_code == 404
        assert client.get(f'/videos/{vid}/stream').status_code == 200
        assert guest.post(f'/videos/{vid}/delete', data={
            'csrf_token': csrf(guest, '/login')
        }).status_code == 403
        assert client.post(f'/videos/{vid}/delete', data={
            'csrf_token': csrf(client, '/admin/videos')
        }).status_code == 302
        assert not (Path(tmp_path) / 'academy_videos' / stored).exists()
        with app.app_context():
            assert VideoLesson.query.count() == 0
    finally:
        app.instance_path = original_instance


def test_video_invalid_signature_is_not_published(client, tmp_path):
    original = app.instance_path
    app.instance_path = str(tmp_path)
    try:
        with app.app_context():
            add_admin()
        admin_login(client)
        response = client.post('/admin/videos/upload', data={
            'csrf_token': csrf(client, '/admin/videos'),
            'title': 'Spoofed', 'language': 'python',
            'video': (io.BytesIO(b'<html>not video</html>'), 'malicious.mp4'),
        }, content_type='multipart/form-data')
        assert response.status_code == 302
        with app.app_context():
            assert VideoLesson.query.count() == 0
        assert list((tmp_path / 'academy_videos').iterdir()) == []
    finally:
        app.instance_path = original


def test_postgres_local_bootstrap_is_random_and_persistent(tmp_path, monkeypatch):
    from scripts import windows_bootstrap
    monkeypatch.setattr(windows_bootstrap, 'ENV', tmp_path / '.env')
    windows_bootstrap.main()
    data = (tmp_path / '.env').read_text(encoding='utf-8')
    assert 'postgresql+psycopg://' in data
    assert 'sqlite' not in data.lower()
    assert 'POSTGRES_PASSWORD=' in data
    windows_bootstrap.main()
    assert data == (tmp_path / '.env').read_text(encoding='utf-8')
    assert (tmp_path / '.env').stat().st_mode & 0o777 == 0o600


def test_admin_is_initialised_from_postgres_cli(client):
    runner = app.test_cli_runner()
    before = runner.invoke(args=['admin-exists'])
    assert before.exit_code == 1
    with app.app_context():
        add_admin()
    after = runner.invoke(args=['admin-exists'])
    assert after.exit_code == 0


def test_windows_launcher_does_not_use_sqlite_and_sets_up_admin_and_postgres():
    root = Path(__file__).resolve().parents[1]
    contents = (root / 'start_local_windows.bat').read_text('utf-8')
    compose = (root / 'compose.yaml').read_text('utf-8')
    assert 'sqlite' not in contents.lower()
    assert 'docker compose -f compose.yaml up -d --wait postgres' in contents
    assert 'set-admin-login admin' in contents
    assert 'import-bundled-videos' in contents
    assert 'import-materials "material to site" --apply' in contents
    assert '127.0.0.1:' in compose
    assert 'academy_postgres_data:' in compose
