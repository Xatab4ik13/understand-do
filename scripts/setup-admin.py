#!/usr/bin/env python3
"""One-time VPS setup; never prints credentials or changes SMTP settings."""
from pathlib import Path
import getpass
import json
import os
import re
import secrets
import subprocess
import unicodedata

project = Path('/var/www/brandalum')
if not (project / '.output/server/index.mjs').exists():
    raise SystemExit('Сначала выполните сборку сайта в /var/www/brandalum.')
data_dir = Path('/var/lib/brandalum')
if (data_dir / 'admin-state.json').exists():
    raise SystemExit('Панель уже настроена. Управляйте администраторами через /admin.')
def clean(value):
    # Drop invisible characters some terminals add when pasting.
    value = unicodedata.normalize('NFKC', value)
    return ''.join(ch for ch in value if unicodedata.category(ch)[0] not in 'CZ' or ch == ' ').strip()

login = clean(input('Логин первого владельца (латиница): ')).lower()
if not re.fullmatch(r'[a-z0-9@._-]{3,100}', login):
    bad = sorted({ch for ch in login if not re.fullmatch(r'[a-z0-9@._-]', ch)})
    hint = ('недопустимые символы: ' + ' '.join(bad) + ' (возможно, русская раскладка)') if bad else 'нужно от 3 символов'
    raise SystemExit('Некорректный логин «' + login + '» — ' + hint + '. Ничего не изменено.')
name = clean(input('Имя владельца: ')) or login
if len(name) > 100:
    raise SystemExit('Имя длиннее 100 символов — ничего не изменено.')
password = getpass.getpass('Пароль (от 12 символов, ввод скрыт): ')
confirmation = getpass.getpass('Повторите пароль: ')
if password != confirmation or not 12 <= len(password) <= 200:
    raise SystemExit('Пароли не совпадают или не подходят — ничего не изменено.')
env_path = project / '.env'
text = env_path.read_text() if env_path.exists() else ''
settings = {
    'ADMIN_LOGIN': login,
    'ADMIN_NAME': name,
    'ADMIN_PASSWORD': password,
    'BRANDALUM_DATA_DIR': str(data_dir),
}
# Keep the existing dealer session secret; generate only if it is absent.
if not re.search(r'(?m)^(?:export\s+)?SESSION_SECRET\s*=\s*\S+', text):
    settings['SESSION_SECRET'] = secrets.token_urlsafe(48)
for key, value in settings.items():
    text = re.sub(r'(?m)^(?:export\s+)?' + re.escape(key) + r'\s*=.*(?:\n|$)', '', text)
    text = text.rstrip('\n') + '\n' + key + '=' + json.dumps(value, ensure_ascii=False) + '\n'
env_path.write_text(text)
env_path.chmod(0o600)
data_dir.mkdir(mode=0o700, parents=True, exist_ok=True)
env = os.environ.copy()
env.update(settings)
subprocess.run(['pm2', 'restart', 'brandalum', '--update-env'], cwd=project, env=env, check=True)
subprocess.run(['pm2', 'save'], check=True)
print('Первый вход настроен. Откройте https://brandalum.ru/admin и войдите выбранным логином и паролем.')