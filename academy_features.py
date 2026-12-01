"""Teacher studio, assignment reviews, and video library for existing Flask Academy.

Adds new tables only. Legacy User, Material, and AdminAccount schemas remain unchanged.
"""
from __future__ import annotations

import hashlib
import hmac
import io
import os
import re
import secrets
import shutil
import socket
import struct
import uuid
import zipfile
from datetime import datetime
from pathlib import Path

import click
from flask import (
    abort, flash, redirect, render_template, request, send_file, session, url_for,
)
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

VIDEO_EXT = {'.mp4': 'video/mp4', '.webm': 'video/webm'}
DOC_EXT = {'.pdf', '.docx', '.txt', '.md', '.jpg', '.jpeg', '.png'}
HOMEWORK_EXT = DOC_EXT | {'.py', '.js', '.java', '.cpp', '.html', '.css'}
DOCUMENT_LIMIT = 15 * 1024 * 1024
HOMEWORK_LIMIT = 10 * 1024 * 1024
VIDEO_LIMIT = 128 * 1024 * 1024


def validate_password(password: str) -> bool:
    return (12 <= len(password) <= 128 and any(c.islower() for c in password)
            and any(c.isupper() for c in password) and any(c.isdigit() for c in password))


def video_signature(header: bytes, ext: str) -> bool:
    if ext == '.mp4':
        return len(header) >= 12 and header[4:8] == b'ftyp'
    if ext == '.webm':
        return header.startswith(b'\x1a\x45\xdf\xa3')
    return False


def document_valid(data: bytes, ext: str) -> bool:
    if not data:
        return False
    if ext == '.pdf':
        return data.startswith(b'%PDF-')
    if ext == '.png':
        return data.startswith(b'\x89PNG\r\n\x1a\n')
    if ext in ('.jpg', '.jpeg'):
        return data.startswith(b'\xff\xd8\xff')
    if ext == '.docx':
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                info = archive.infolist()
                return (len(info) < 1500 and
                        sum(x.file_size for x in info) <= 25 * 1024 * 1024 and
                        'word/document.xml' in archive.namelist())
        except (zipfile.BadZipFile, OSError, ValueError):
            return False
    if ext in ('.txt', '.md', '.py', '.js', '.java', '.cpp', '.html', '.css'):
        try:
            data.decode('utf-8')
            return True
        except UnicodeDecodeError:
            return False
    return False


def scan_path_clamd(path: Path, socket_path: str) -> bool:
    """Stream a file to ClamAV over a local UNIX socket; fail closed on errors.

    ClamAV StreamMaxLength must be >= VIDEO_LIMIT for large public videos.
    """
    if not socket_path:
        return False
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as sock:
        sock.settimeout(30)
        sock.connect(socket_path)
        sock.sendall(b'zINSTREAM\0')
        with path.open('rb') as src:
            while True:
                part = src.read(1024 * 1024)
                if not part:
                    break
                sock.sendall(struct.pack('>I', len(part)))
                sock.sendall(part)
        sock.sendall(struct.pack('>I', 0))
        response = bytearray()
        while len(response) < 8192:
            chunk = sock.recv(min(2048, 8192 - len(response)))
            if not chunk:
                break
            response.extend(chunk)
            if b'\0' in chunk:
                break
    return bytes(response).split(b'\0')[0].strip() == b'stream: OK'


def register_features(app, db, User, Material, core):
    class TeacherAccount(db.Model):
        __tablename__ = 'teacher_account'
        id = db.Column(db.Integer, primary_key=True)
        username = db.Column(db.String(50), unique=True, nullable=False)
        display_name = db.Column(db.String(120), nullable=False)
        password_hash = db.Column(db.String(255), nullable=False)
        session_version = db.Column(db.String(64), nullable=False)
        is_active = db.Column(db.Boolean, nullable=False, default=True)
        created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

        def set_password(self, password):
            if not validate_password(password):
                raise ValueError('Weak teacher password')
            self.password_hash = generate_password_hash(password)
            self.session_version = secrets.token_hex(32)

        def check_password(self, password):
            return check_password_hash(self.password_hash, password)

    class TeacherMaterial(db.Model):
        __tablename__ = 'teacher_material'
        material_id = db.Column(db.Integer, db.ForeignKey('material.id', ondelete='CASCADE'), primary_key=True)
        teacher_id = db.Column(db.Integer, db.ForeignKey('teacher_account.id', ondelete='CASCADE'), nullable=False)
        material = db.relationship('Material')

    class HomeworkAssignment(db.Model):
        __tablename__ = 'homework_assignment'
        id = db.Column(db.Integer, primary_key=True)
        teacher_id = db.Column(db.Integer, db.ForeignKey('teacher_account.id', ondelete='CASCADE'), nullable=False)
        title = db.Column(db.String(200), nullable=False)
        language = db.Column(db.String(50), nullable=False)
        description = db.Column(db.Text, nullable=False)
        points = db.Column(db.Integer, nullable=False, default=100)
        published = db.Column(db.Boolean, nullable=False, default=True)
        created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
        teacher = db.relationship('TeacherAccount')

    class HomeworkSubmission(db.Model):
        __tablename__ = 'homework_submission'
        id = db.Column(db.Integer, primary_key=True)
        assignment_id = db.Column(db.Integer, db.ForeignKey('homework_assignment.id', ondelete='CASCADE'), nullable=False)
        student_id = db.Column(db.Integer, db.ForeignKey('user.id', ondelete='CASCADE'), nullable=False)
        answer = db.Column(db.Text, nullable=False, default='')
        attachment_filename = db.Column(db.String(255), nullable=True)
        attachment_path = db.Column(db.String(80), nullable=True)
        status = db.Column(db.String(24), nullable=False, default='submitted')
        score = db.Column(db.Integer, nullable=True)
        feedback = db.Column(db.Text, nullable=True)
        submitted_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
        reviewed_at = db.Column(db.DateTime, nullable=True)
        assignment = db.relationship('HomeworkAssignment')
        student = db.relationship('User')
        __table_args__ = (db.UniqueConstraint('assignment_id', 'student_id', name='uq_homework_student'),)

    class VideoLesson(db.Model):
        __tablename__ = 'video_lesson'
        id = db.Column(db.Integer, primary_key=True)
        title = db.Column(db.String(200), nullable=False)
        description = db.Column(db.Text, nullable=True)
        language = db.Column(db.String(50), nullable=False, default='python')
        original_filename = db.Column(db.String(255), nullable=False)
        stored_filename = db.Column(db.String(100), unique=True, nullable=False)
        mime_type = db.Column(db.String(30), nullable=False)
        size_bytes = db.Column(db.BigInteger, nullable=False)
        sha256 = db.Column(db.String(64), unique=True, nullable=False)
        teacher_id = db.Column(db.Integer, db.ForeignKey('teacher_account.id', ondelete='SET NULL'), nullable=True)
        published = db.Column(db.Boolean, nullable=False, default=True)
        created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
        teacher = db.relationship('TeacherAccount')

    with app.app_context():
        db.create_all()  # Creates only new tables; does not drop or rewrite existing data.

    def teacher_current():
        uid = session.get('teacher_id')
        version = session.get('teacher_session_version')
        if not isinstance(uid, int) or not isinstance(version, str):
            return None
        account = db.session.get(TeacherAccount, uid)
        if not account or not account.is_active:
            return None
        if not hmac.compare_digest(account.session_version, version):
            return None
        return account

    def teacher_required(view):
        from functools import wraps
        @wraps(view)
        def gate(*args, **kwargs):
            if not teacher_current():
                if request.method not in ('GET', 'HEAD', 'OPTIONS'):
                    abort(403)
                return redirect(url_for('teacher_login'))
            return view(*args, **kwargs)
        return gate

    def can_manage_video(video):
        teacher = teacher_current()
        return core.is_admin() or bool(teacher and video.teacher_id == teacher.id)

    def video_folder():
        p = Path(app.instance_path) / 'academy_videos'
        p.mkdir(parents=True, exist_ok=True)
        return p

    def homework_folder():
        p = Path(app.instance_path) / 'academy_homework'
        p.mkdir(parents=True, exist_ok=True)
        return p

    def receive_video(upload, title, description, language, teacher_id=None):
        name = secure_filename(upload.filename or '')
        ext = Path(name).suffix.lower()
        if ext not in VIDEO_EXT:
            raise ValueError('Разрешены только MP4 и WebM.')
        if not (1 <= len(title) <= 200 and len(description) <= 4000 and 1 <= len(language) <= 50):
            raise ValueError('Проверьте название, описание и язык курса.')
        destination = video_folder() / (uuid.uuid4().hex + ext)
        digest = hashlib.sha256()
        total = 0
        try:
            with destination.open('xb') as dst:
                header = b''
                while True:
                    chunk = upload.stream.read(1024 * 1024)
                    if not chunk:
                        break
                    total += len(chunk)
                    if total > VIDEO_LIMIT:
                        raise ValueError('Видео превышает 128 МБ.')
                    if not header:
                        header = chunk[:32]
                    dst.write(chunk)
                    digest.update(chunk)
            if not video_signature(header, ext):
                raise ValueError('Файл не соответствует формату видео.')
            if app.config.get('UPLOAD_ANTIVIRUS_REQUIRED'):
                try:
                    clean = scan_path_clamd(destination, app.config.get('CLAMAV_SOCKET'))
                except Exception:
                    clean = False
                    app.logger.exception('Video ClamAV unavailable')
                if not clean:
                    raise ValueError('Антивирус не подтвердил безопасность видео.')
            if VideoLesson.query.filter_by(sha256=digest.hexdigest()).first():
                raise ValueError('Это видео уже добавлено.')
            video = VideoLesson(
                title=title, description=description, language=language,
                original_filename=name, stored_filename=destination.name,
                mime_type=VIDEO_EXT[ext], size_bytes=total,
                sha256=digest.hexdigest(), teacher_id=teacher_id,
            )
            db.session.add(video)
            db.session.commit()
            return video
        except Exception:
            db.session.rollback()
            destination.unlink(missing_ok=True)
            raise

    def require_valid_file(upload, extensions, max_bytes):
        if not upload or not upload.filename:
            raise ValueError('Выберите файл.')
        file_name = secure_filename(upload.filename)
        ext = Path(file_name).suffix.lower()
        if ext not in extensions:
            raise ValueError('Недопустимый формат файла.')
        data = upload.stream.read(max_bytes + 1)
        if len(data) > max_bytes:
            raise ValueError('Файл превышает разрешённый размер.')
        if not document_valid(data, ext):
            raise ValueError('Файл повреждён или его формат не соответствует расширению.')
        if app.config.get('UPLOAD_ANTIVIRUS_REQUIRED'):
            from security_features import scan_upload_with_clamd
            try:
                clean, _ = scan_upload_with_clamd(data, app.config.get('CLAMAV_SOCKET'))
            except Exception:
                clean = False
                app.logger.exception('ClamAV scanner unavailable')
            if not clean:
                raise ValueError('Антивирус не подтвердил безопасность файла.')
        return file_name, data

    @app.context_processor
    def inject_teacher_links():
        return {'teacher_logged_in': lambda: teacher_current() is not None}

    @app.route('/teacher/login', methods=['GET', 'POST'])
    def teacher_login():
        if teacher_current():
            return redirect(url_for('teacher_dashboard'))
        if request.method == 'POST':
            username = request.form.get('username', '').strip()[:50]
            password = request.form.get('password', '')
            if core.rate_limited('teacher', username):
                flash('Слишком много попыток. Повторите через 15 минут.', 'danger')
                return render_template('teacher_login.html'), 429
            account = TeacherAccount.query.filter_by(username=username, is_active=True).first()
            if not account or not account.check_password(password):
                core.rate_fail('teacher', username)
                flash('Неправильный логин или пароль.', 'danger')
                return render_template('teacher_login.html'), 401
            core.rate_clear('teacher', username)
            session.clear()
            session.permanent = True
            session['csrf_token'] = secrets.token_hex(32)
            session['teacher_id'] = account.id
            session['teacher_session_version'] = account.session_version
            return redirect(url_for('teacher_dashboard'))
        return render_template('teacher_login.html')

    @app.route('/teacher/logout', methods=['POST'])
    def teacher_logout():
        session.clear()
        return redirect(url_for('teacher_login'))

    @app.route('/admin/teachers', methods=['GET', 'POST'])
    @core.admin_required
    def manage_teachers():
        if request.method == 'POST':
            username = request.form.get('username', '').strip()
            display = request.form.get('display_name', '').strip()
            password = request.form.get('password', '')
            if not re.fullmatch(r'[A-Za-z0-9_]{3,30}', username) or not 2 <= len(display) <= 120:
                flash('Проверьте логин и имя преподавателя.', 'danger')
            elif not validate_password(password):
                flash('Пароль: 12+ символов, большие и маленькие буквы, цифра.', 'danger')
            elif TeacherAccount.query.filter_by(username=username).first():
                flash('Логин преподавателя уже занят.', 'danger')
            else:
                teacher = TeacherAccount(username=username, display_name=display)
                teacher.set_password(password)
                db.session.add(teacher)
                db.session.commit()
                flash('Преподаватель добавлен. Пароль сохранён только в виде хеша.', 'success')
            return redirect(url_for('manage_teachers'))
        teachers = TeacherAccount.query.order_by(TeacherAccount.id).all()
        return render_template('admin_teachers.html', teachers=teachers)

    @app.route('/admin/teachers/<int:teacher_id>/update', methods=['POST'])
    @core.admin_required
    def update_teacher(teacher_id):
        teacher = db.get_or_404(TeacherAccount, teacher_id)
        action = request.form.get('action')
        if action == 'toggle':
            teacher.is_active = not teacher.is_active
            teacher.session_version = secrets.token_hex(32)
        elif action == 'password':
            pwd = request.form.get('password', '')
            if not validate_password(pwd):
                abort(400)
            teacher.set_password(pwd)
        else:
            abort(400)
        db.session.commit()
        return redirect(url_for('manage_teachers'))

    @app.route('/teacher')
    @teacher_required
    def teacher_dashboard():
        teacher = teacher_current()
        owned = (db.session.query(Material).join(TeacherMaterial)
                 .filter(TeacherMaterial.teacher_id == teacher.id)
                 .order_by(Material.id.desc()).limit(100).all())
        assignments = HomeworkAssignment.query.filter_by(teacher_id=teacher.id).order_by(
            HomeworkAssignment.id.desc()).all()
        submissions = (db.session.query(HomeworkSubmission).join(HomeworkAssignment)
                       .filter(HomeworkAssignment.teacher_id == teacher.id)
                       .order_by(HomeworkSubmission.submitted_at.desc()).limit(200).all())
        videos = VideoLesson.query.filter_by(teacher_id=teacher.id).order_by(VideoLesson.id.desc()).all()
        return render_template('teacher_dashboard.html', teacher=teacher, materials=owned,
                               assignments=assignments, submissions=submissions, videos=videos)

    @app.route('/teacher/materials', methods=['POST'])
    @teacher_required
    def teacher_add_material():
        teacher = teacher_current()
        title = request.form.get('title', '').strip()
        language = request.form.get('language', '').strip()
        typ = request.form.get('type', 'theory')
        if not 1 <= len(title) <= 512 or not 1 <= len(language) <= 50 or typ not in ('theory', 'practice'):
            abort(400)
        try:
            filename, data = require_valid_file(request.files.get('file'), DOC_EXT, DOCUMENT_LIMIT)
            material = Material(title=title, language=language, type=typ,
                                file_name=filename, file_data=data)
            db.session.add(material)
            db.session.flush()
            db.session.add(TeacherMaterial(material_id=material.id, teacher_id=teacher.id))
            db.session.commit()
            flash('Материал опубликован.', 'success')
        except (ValueError, IntegrityError) as exc:
            db.session.rollback()
            flash(str(exc) if isinstance(exc, ValueError) else 'Ошибка записи материала.', 'danger')
        return redirect(url_for('teacher_dashboard'))

    @app.route('/teacher/materials/<int:material_id>/delete', methods=['POST'])
    @teacher_required
    def teacher_delete_material(material_id):
        teacher = teacher_current()
        owned = db.session.get(TeacherMaterial, material_id)
        if not owned or owned.teacher_id != teacher.id:
            abort(403)
        # Keep existing learner progress/history integrity on deletion.
        core.MaterialOpen.query.filter_by(material_id=material_id).delete(synchronize_session=False)
        core.PracticeCompletion.query.filter_by(material_id=material_id).delete(synchronize_session=False)
        db.session.delete(owned)
        db.session.delete(db.get_or_404(Material, material_id))
        db.session.commit()
        flash('Материал удалён.', 'info')
        return redirect(url_for('teacher_dashboard'))

    @app.route('/teacher/assignments', methods=['POST'])
    @teacher_required
    def teacher_add_assignment():
        teacher = teacher_current()
        title = request.form.get('title', '').strip()
        language = request.form.get('language', '').strip()
        description = request.form.get('description', '').strip()
        if not 3 <= len(title) <= 200 or not 1 <= len(language) <= 50 or not 10 <= len(description) <= 12000:
            abort(400)
        assignment = HomeworkAssignment(teacher_id=teacher.id, title=title,
                                        language=language, description=description,
                                        published=True)
        db.session.add(assignment)
        db.session.commit()
        flash('Домашнее задание опубликовано.', 'success')
        return redirect(url_for('teacher_dashboard'))

    @app.route('/teacher/assignments/<int:assignment_id>/edit', methods=['POST'])
    @teacher_required
    def teacher_edit_assignment(assignment_id):
        assignment = db.get_or_404(HomeworkAssignment, assignment_id)
        if assignment.teacher_id != teacher_current().id:
            abort(403)
        title = request.form.get('title', '').strip()
        language = request.form.get('language', '').strip()
        description = request.form.get('description', '').strip()
        if not 3 <= len(title) <= 200 or not 1 <= len(language) <= 50 or not 10 <= len(description) <= 12000:
            abort(400)
        assignment.title = title
        assignment.language = language
        assignment.description = description
        db.session.commit()
        flash('Изменения задания сохранены.', 'success')
        return redirect(url_for('teacher_dashboard'))

    @app.route('/teacher/assignments/<int:assignment_id>/toggle', methods=['POST'])
    @teacher_required
    def teacher_toggle_assignment(assignment_id):
        assignment = db.get_or_404(HomeworkAssignment, assignment_id)
        if assignment.teacher_id != teacher_current().id:
            abort(403)
        assignment.published = not assignment.published
        db.session.commit()
        return redirect(url_for('teacher_dashboard'))

    @app.route('/assignments')
    def assignments_list():
        assignments = HomeworkAssignment.query.filter_by(published=True).order_by(
            HomeworkAssignment.created_at.desc()).limit(100).all()
        return render_template('assignments.html', assignments=assignments)

    @app.route('/assignment/<int:assignment_id>', methods=['GET', 'POST'])
    def assignment_detail(assignment_id):
        assignment = db.get_or_404(HomeworkAssignment, assignment_id)
        if not assignment.published:
            abort(404)
        student_id = session.get('user_id') if core.student_session_valid() else None
        submission = (HomeworkSubmission.query.filter_by(assignment_id=assignment.id,
                                                         student_id=student_id).first()
                      if student_id else None)
        if request.method == 'POST':
            if not student_id:
                abort(403)
            if submission and submission.status == 'graded':
                abort(409)
            answer = request.form.get('answer', '').strip()
            if not 5 <= len(answer) <= 12000:
                abort(400)
            uploaded = request.files.get('attachment')
            new_filename = None
            new_path = None
            if uploaded and uploaded.filename:
                try:
                    new_filename, data = require_valid_file(uploaded, HOMEWORK_EXT, HOMEWORK_LIMIT)
                except ValueError:
                    abort(400)
                new_path = uuid.uuid4().hex + Path(new_filename).suffix.lower()
                (homework_folder() / new_path).write_bytes(data)
            old_path = submission.attachment_path if submission else None
            if submission is None:
                submission = HomeworkSubmission(assignment_id=assignment.id,
                                                student_id=student_id)
                db.session.add(submission)
            submission.answer = answer
            submission.status = 'submitted'
            submission.score = None
            submission.feedback = None
            submission.submitted_at = datetime.utcnow()
            submission.reviewed_at = None
            if new_path:
                submission.attachment_filename = new_filename
                submission.attachment_path = new_path
            try:
                db.session.commit()
            except Exception:
                db.session.rollback()
                if new_path:
                    (homework_folder() / new_path).unlink(missing_ok=True)
                raise
            if old_path and new_path:
                (homework_folder() / old_path).unlink(missing_ok=True)
            flash('Решение отправлено преподавателю.', 'success')
            return redirect(url_for('assignment_detail', assignment_id=assignment.id))
        return render_template('assignment_detail.html', assignment=assignment,
                               submission=submission, logged_in=bool(student_id))

    @app.route('/homework/attachment/<int:submission_id>')
    def homework_attachment(submission_id):
        submission = db.get_or_404(HomeworkSubmission, submission_id)
        teacher = teacher_current()
        student_id = session.get('user_id') if core.student_session_valid() else None
        allowed = (core.is_admin() or student_id == submission.student_id or
                   bool(teacher and teacher.id == submission.assignment.teacher_id))
        if not allowed:
            abort(403)
        if not submission.attachment_path:
            abort(404)
        file_path = homework_folder() / submission.attachment_path
        if not file_path.is_file():
            abort(404)
        response = send_file(file_path, as_attachment=True,
                             download_name=submission.attachment_filename or 'homework.txt')
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['Cache-Control'] = 'no-store'
        return response

    @app.route('/teacher/submissions/<int:submission_id>/review', methods=['POST'])
    @teacher_required
    def teacher_review_submission(submission_id):
        submission = db.get_or_404(HomeworkSubmission, submission_id)
        if submission.assignment.teacher_id != teacher_current().id:
            abort(403)
        status = request.form.get('status')
        feedback = request.form.get('feedback', '').strip()
        if len(feedback) > 2000 or status not in ('graded', 'revision_requested'):
            abort(400)
        if status == 'graded':
            try:
                score = int(request.form.get('score', ''))
            except (TypeError, ValueError):
                abort(400)
            if not 0 <= score <= submission.assignment.points:
                abort(400)
            submission.score = score
        else:
            submission.score = None
        submission.feedback = feedback
        submission.status = status
        submission.reviewed_at = datetime.utcnow()
        db.session.commit()
        flash('Проверка сохранена.', 'success')
        return redirect(url_for('teacher_dashboard'))

    @app.route('/videos')
    def videos_list():
        videos = VideoLesson.query.filter_by(published=True).order_by(VideoLesson.id.desc()).all()
        return render_template('videos.html', videos=videos)

    @app.route('/videos/<int:video_id>')
    def video_detail(video_id):
        video = db.get_or_404(VideoLesson, video_id)
        if not video.published and not can_manage_video(video):
            abort(404)
        return render_template('video_detail.html', video=video)

    @app.route('/videos/<int:video_id>/stream')
    def video_stream(video_id):
        video = db.get_or_404(VideoLesson, video_id)
        if not video.published and not can_manage_video(video):
            abort(404)
        file_path = video_folder() / video.stored_filename
        if file_path.parent != video_folder() or not file_path.is_file():
            abort(404)
        response = send_file(file_path, mimetype=video.mime_type,
                             as_attachment=False, conditional=True,
                             download_name=video.original_filename)
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['Cache-Control'] = 'private, max-age=0'
        return response

    @app.route('/admin/videos')
    @core.admin_required
    def admin_videos():
        videos = VideoLesson.query.order_by(VideoLesson.id.desc()).all()
        return render_template('video_manager.html', videos=videos,
                               admin_mode=True)

    @app.route('/admin/videos/upload', methods=['POST'])
    @core.admin_required
    def admin_video_upload():
        return save_video(None, 'admin_videos')

    @app.route('/teacher/videos/upload', methods=['POST'])
    @teacher_required
    def teacher_video_upload():
        return save_video(teacher_current().id, 'teacher_dashboard')

    def save_video(teacher_id, destination):
        title = request.form.get('title', '').strip()
        desc = request.form.get('description', '').strip()
        language = request.form.get('language', 'python').strip()
        upload = request.files.get('video')
        if upload is None:
            abort(400)
        try:
            receive_video(upload, title, desc, language, teacher_id=teacher_id)
            flash('Видео добавлено в библиотеку.', 'success')
        except ValueError as exc:
            flash(str(exc), 'danger')
        except Exception:
            app.logger.exception('Video upload failed')
            flash('Не удалось сохранить видео. Проверьте сервер и хранилище.', 'danger')
        return redirect(url_for(destination))

    @app.route('/videos/<int:video_id>/edit', methods=['POST'])
    def video_edit(video_id):
        video = db.get_or_404(VideoLesson, video_id)
        if not can_manage_video(video):
            abort(403)
        title = request.form.get('title', '').strip()
        description = request.form.get('description', '').strip()
        language = request.form.get('language', '').strip()
        if not 1 <= len(title) <= 200 or len(description) > 4000 or not 1 <= len(language) <= 50:
            abort(400)
        video.title = title
        video.description = description
        video.language = language
        db.session.commit()
        flash('Описание видео обновлено.', 'success')
        return redirect(url_for('admin_videos' if core.is_admin() else 'teacher_dashboard'))

    @app.route('/videos/<int:video_id>/toggle', methods=['POST'])
    def video_toggle(video_id):
        video = db.get_or_404(VideoLesson, video_id)
        if not can_manage_video(video):
            abort(403)
        video.published = not video.published
        db.session.commit()
        return redirect(url_for('admin_videos' if core.is_admin() else 'teacher_dashboard'))

    @app.route('/videos/<int:video_id>/delete', methods=['POST'])
    def video_delete(video_id):
        video = db.get_or_404(VideoLesson, video_id)
        if not can_manage_video(video):
            abort(403)
        path = video_folder() / video.stored_filename
        db.session.delete(video)
        db.session.commit()
        path.unlink(missing_ok=True)
        flash('Видео удалено.', 'info')
        return redirect(url_for('admin_videos' if core.is_admin() else 'teacher_dashboard'))

    @app.cli.command('import-bundled-videos')
    def import_bundled_videos():
        """Import existing public sample clips once, preserving originals."""
        imported, skipped = 0, 0
        for path in sorted((Path(app.root_path) / 'icons').glob('*.mp4')):
            try:
                with path.open('rb') as src:
                    from types import SimpleNamespace
                    upload = SimpleNamespace(filename=path.name, stream=src)
                    receive_video(upload, path.stem[:200],
                                  'Видео из ранее созданной библиотеки Green Code Academy.',
                                  'python')
                imported += 1
            except ValueError:
                skipped += 1
            except Exception:
                app.logger.exception('Could not import bundled video: %s', path.name)
                skipped += 1
        click.echo(f'Video library: {imported} imported, {skipped} skipped.')

    return TeacherAccount, HomeworkAssignment, HomeworkSubmission, VideoLesson
