"""Build ZIP of isolated Studio Edition without credentials and generated data."""
from __future__ import annotations

import hashlib
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT=Path(__file__).resolve().parents[1]
ZIP=ROOT.parent/'GreenCodeAcademy_Studio_Standalone_2026-12-01.zip'
EXCLUDED_DIRS={'.venv','.git','.idea','__pycache__','.pytest_cache',
               'instance','dist','.mypy_cache','.ruff_cache','node_modules'}
EXCLUDED_NAMES={'.env','.preview_secret','desktop.ini','Thumbs.db'}
EXCLUDED_EXT={'.sqlite','.sqlite3','.db','.pyc','.pyo','.log','.p12','.pfx','.pem','.key'}


def include(path:Path)->bool:
    rel=path.relative_to(ROOT)
    if any(p in EXCLUDED_DIRS for p in rel.parts):return False
    if path.name in EXCLUDED_NAMES:return False
    if path.suffix.lower() in EXCLUDED_EXT:return False
    if path.name.startswith('.env') and path.name!='.env.example':return False
    if path.name.startswith('~$'):return False
    return True


def main():
    files=sorted(p for p in ROOT.rglob('*') if p.is_file() and include(p))
    with ZipFile(ZIP,'w',ZIP_DEFLATED,compresslevel=8) as archive:
        for path in files:
            archive.write(path,f'{ROOT.name}/{path.relative_to(ROOT).as_posix()}')
    with ZipFile(ZIP) as archive:
        bad=archive.testzip()
        if bad is not None:raise RuntimeError('ZIP corruption: '+bad)
        names=archive.namelist()
        if not any(n.endswith('/app.py') for n in names):raise RuntimeError('missing app.py')
        if not any(n.endswith('/academy_features.py') for n in names):raise RuntimeError('missing teacher/video routes')
        if not any(n.endswith('/start_local_windows.bat') for n in names):raise RuntimeError('missing Windows launch script')
        assert len([n for n in names if n.lower().endswith('.docx')])>=190
        assert len([n for n in names if n.lower().endswith('.mp4')])>=8
        assert not any('/.env' in n and not n.endswith('.env.example') for n in names)
    digest=hashlib.sha256(ZIP.read_bytes()).hexdigest()
    print('ZIP:',ZIP)
    print('FILES:',len(files),'BYTES:',ZIP.stat().st_size)
    print('SHA256:',digest)


if __name__=='__main__':main()
