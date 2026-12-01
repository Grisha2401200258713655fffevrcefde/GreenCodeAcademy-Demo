"""Run only against a fresh, dedicated PostgreSQL CI database.

    TEST_POSTGRES_URL=postgresql+psycopg://user:pass@localhost:5432/academy_studio_ci
    python -m pytest -q tests/test_postgres_studio.py
"""
import os
import uuid
from urllib.parse import urlparse

import pytest

uri=os.getenv('TEST_POSTGRES_URL')
if not uri:
    pytest.skip('Dedicated PostgreSQL test DSN not configured',allow_module_level=True)
if urlparse(uri).path != '/academy_studio_ci':
    raise RuntimeError('Refusing to test any database except academy_studio_ci')
os.environ['DATABASE_URL']=uri
os.environ.setdefault('SECRET_KEY','unit-test-secret-key-unique-and-long-enough-123456789')
os.environ.setdefault('APP_ENV','development')

from app import app,db,User,TeacherAccount,HomeworkAssignment,HomeworkSubmission,VideoLesson


def test_postgres_teacher_homework_and_video_metadata():
    with app.app_context():
        assert db.engine.dialect.name=='postgresql'
        db.create_all()
        key=uuid.uuid4().hex[:12]
        teacher=TeacherAccount(username='teach_'+key,display_name='Test teacher')
        teacher.set_password('TeacherPasswordStrong123')
        student=User(username='stud_'+key,email=key+'@example.test')
        student.set_password('StudentPasswordStrong123')
        db.session.add_all([teacher,student]);db.session.flush()
        hw=HomeworkAssignment(teacher_id=teacher.id,title='Test assignment',language='python',description='Create a function to add two numbers')
        db.session.add(hw);db.session.flush()
        sub=HomeworkSubmission(assignment_id=hw.id,student_id=student.id,answer='return 2 + 2')
        db.session.add(sub);db.session.flush()
        video=VideoLesson(title='Test clip',language='python',original_filename='video.mp4',stored_filename=key+'.mp4',mime_type='video/mp4',size_bytes=128,sha256=key.ljust(64,'a'),teacher_id=teacher.id)
        db.session.add(video);db.session.commit()
        try:
            assert HomeworkSubmission.query.filter_by(student_id=student.id).one().assignment_id==hw.id
            assert VideoLesson.query.filter_by(teacher_id=teacher.id).count()==1
        finally:
            db.session.delete(sub);db.session.delete(video);db.session.delete(hw)
            db.session.delete(student);db.session.delete(teacher)
            db.session.commit()
