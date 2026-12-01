"""Render a visually accurate, explicitly nonfunctional homepage preview.

Uses demonstration counters only; must not be interpreted as a running web app.
"""
from pathlib import Path
from types import SimpleNamespace
from jinja2 import Environment, FileSystemLoader

ROOT=Path(__file__).resolve().parents[1]
env=Environment(loader=FileSystemLoader(ROOT/'templates'),autoescape=True)

def url_for(endpoint,**values):
    if endpoint=='static': return 'static/'+values['filename']
    return '#open-with-Flask'

env.globals.update(
    url_for=url_for,
    get_flashed_messages=lambda **kwargs: [],
    student_logged_in=lambda: False,
    teacher_logged_in=lambda: False,
    is_admin=lambda: False,
    csrf_token=lambda:'DEMO-ONLY',
    request=SimpleNamespace(endpoint='index'),
)
html=env.get_template('index.html').render(
    materials_count='—',directions_count='—',video_count='—',homework_count='—',
    featured_languages=[('python','—'),('js','—'),('css','—'),('cpp','—'),('java','—'),('go','—')],
    latest_materials=[],
)
html=html.replace('<body>','<body>\n<div role="note" style="background:#ffcf74;color:#162721;text-align:center;padding:6px 12px;font:700 12px system-ui;position:relative;z-index:1500">ДЕМОНСТРАЦИЯ ДИЗАЙНА · Кнопки заработают после запуска Flask с PostgreSQL</div>',1)
(ROOT/'preview.html').write_text(html,encoding='utf-8')
print('Static design preview created:',ROOT/'preview.html')
