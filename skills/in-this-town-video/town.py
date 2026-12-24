#!/usr/bin/env python3
"""In This Town video maker: a story file in, a finished vertical MP4 out. Runs on your own computer.

  python3 town.py setup                      install everything once (about 1.5 GB)
  python3 town.py check   story.json         find mistakes in a story, in under a second
  python3 town.py preview story.json         one still per shot on a contact sheet
  python3 town.py make    story.json         the finished 1080x1920 video
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time

HERE = Path(__file__).resolve().parent
HOME = Path(os.environ.get('ITT_HOME') or Path.home() / '.in-this-town-video').expanduser().resolve()
VENV_PYTHON = HOME / 'venv' / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
VOCAB = json.loads((HERE / 'vocab.json').read_text(encoding='utf-8'))

# Spoken words and shots that fit each length at a natural reading speed.
WORDS = {15: (32, 48), 30: (72, 104), 60: (150, 212)}
SHOTS = {15: (7, 13), 30: (13, 22), 60: (24, 40)}
SETTINGS = {'seconds': 30, 'hero': 'boy', 'voice': 'af_heart', 'captions': 'yellow'}
CHOICES = {'seconds': 'seconds', 'hero': 'heroes', 'voice': 'voices', 'captions': 'captions'}
# Fields a shot may leave out. "say", "set", "who" and "move" are always needed.
DEFAULTS = {'time': 'day', 'cam': 'medium', 'face': 'happy', 'with': 'none', 'withMove': 'idle', 'withFace': 'happy',
            'prop': 'none', 'fx': 'none', 'giant': False, 'hit': False, 'sign': None}
LISTS = {**{f: f for f in ('set', 'time', 'cam', 'who', 'move', 'face', 'with', 'prop', 'fx')}, 'withMove': 'move', 'withFace': 'face'}
SIGN = re.compile(r"[A-Za-z0-9 '!?.,:&-]{1,28}")


def clean(text):
    """The narrator reads plain words only."""
    text = re.sub('[\u2018\u2019]', "'", text)
    text = re.sub('[\u2013\u2014;:]+', ',', text)
    return re.sub(r'\s+', ' ', re.sub(r"[^\w\s'.,!?%$-]|_", '', text)).strip()


def read_story(value):
    """Returns (job, problems, notes). A job is only usable when there are no problems."""
    if not isinstance(value, dict) or not isinstance(value.get('shots'), list) or not value['shots']:
        return None, ['The file must be {"title", "seconds", "hero", "voice", "captions", "shots": [...]}.'], []
    problems, notes = [], []
    job = {name: value.get(name, default) for name, default in SETTINGS.items()}
    for name, key in CHOICES.items():
        if isinstance(job[name], bool) or job[name] not in VOCAB[key]:
            problems.append(f'{name}: {job[name]!r} is not one of {", ".join(map(str, VOCAB[key]))}.')
    for name in sorted(set(value) - set(SETTINGS) - {'title', 'shots'}):
        problems.append(f'Unknown setting {name!r}.')
    shots = []
    for number, raw in enumerate(value['shots'], 1):
        if not isinstance(raw, dict):
            problems.append(f'Shot {number} is not an object.')
            continue
        shot = {**DEFAULTS, **raw}
        for name in sorted(set(raw) - set(LISTS) - {'say', 'giant', 'hit', 'sign'}):
            problems.append(f'Shot {number}: unknown field {name!r}.')
        say = clean(shot['say']) if isinstance(shot.get('say'), str) else ''
        if not re.search(r'[A-Za-z0-9]', say) or len(say) > 200:
            problems.append(f'Shot {number}: "say" needs a few plain English words, at most 200 characters.')
        shot['say'] = say
        for field, key in LISTS.items():
            if shot.get(field) not in VOCAB[key]:
                problems.append(f'Shot {number}: {field} {shot.get(field)!r} is not one of {", ".join(VOCAB[key])}.')
        for field in ('giant', 'hit'):
            if not isinstance(shot[field], bool):
                problems.append(f'Shot {number}: {field} must be true or false.')
        if shot['sign'] is not None and not (isinstance(shot['sign'], str) and SIGN.fullmatch(shot['sign'])):
            problems.append(f"Shot {number}: a sign holds 1 to 28 plain characters (letters, digits, space and ' ! ? . , : & -).")
        if shot['giant'] is True and (shot['prop'] == 'none' or shot['sign']):
            problems.append(f'Shot {number}: a giant shot needs a prop and no sign.')
        if shot['with'] != 'none' and shot['with'] == shot.get('who'):
            problems.append(f'Shot {number}: who and with are the same character.')
        shots.append({key: shot.get(key) for key in ('say', *LISTS, 'giant', 'hit', 'sign')})
    if not problems:
        low, high = WORDS[job['seconds']]
        fewest, most = SHOTS[job['seconds']]
        words = len(' '.join(shot['say'] for shot in shots).split())
        if not fewest <= len(shots) <= most:
            problems.append(f'{job["seconds"]} seconds needs {fewest} to {most} shots, not {len(shots)}.')
        if not low - 4 <= words <= high + 8:
            problems.append(f'{job["seconds"]} seconds needs {low} to {high} spoken words, not {words}.')
        if not re.match(r'in this town\b', shots[0]['say'], re.I):
            notes.append('The first line does not start with "In this town".')
        if sum(shot['hit'] for shot in shots) != 1:
            notes.append('Exactly one shot should have "hit": true, the moment the music stops.')
        if not any('hero' in (shot['who'], shot['with']) for shot in shots):
            notes.append('The hero never appears.')
        if not shots[-1]['say'].endswith(('.', '!', '?')):
            shots[-1]['say'] = shots[-1]['say'].rstrip(',') + '.'
    job['story'] = {'shots': shots}
    return job, problems, notes


def load(path):
    try:
        value = json.loads(Path(path).read_text(encoding='utf-8'))
    except OSError as error:
        sys.exit(f'Cannot read {path}: {error.strerror}')
    except ValueError as error:
        sys.exit(f'{path} is not valid JSON: {error}')
    job, problems, notes = read_story(value)
    for line in problems:
        print('FIX  ' + line)
    for line in notes:
        print('NOTE ' + line)
    if problems:
        sys.exit(1)
    return job


def stamp():
    digest = hashlib.sha256()
    for name in ('requirements.txt', 'package-lock.json'):
        digest.update((HERE / name).read_bytes())
    return digest.hexdigest()


def find_browser():
    """An installed Chrome, Edge or Chromium. None means setup downloads a headless one."""
    given = os.environ.get('CHROMIUM_PATH')
    if given:
        return given
    names = ('google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'chrome', 'msedge')
    paths = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
             '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
    for root in filter(None, (os.environ.get(k) for k in ('PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA'))):
        paths += [root + r'\Google\Chrome\Application\chrome.exe', root + r'\Microsoft\Edge\Application\msedge.exe']
    return next((p for p in paths if Path(p).is_file()), None) or next(filter(None, map(shutil.which, names)), None)


def environment():
    env = {**os.environ, 'ITT_HOME': str(HOME), 'HF_HOME': str(HOME / 'models'), 'PLAYWRIGHT_BROWSERS_PATH': str(HOME / 'browser'),
           'HF_HUB_DISABLE_TELEMETRY': '1', 'PYTHONUTF8': '1', 'PYTHONWARNINGS': 'ignore'}
    browser = find_browser()
    if browser:
        env['CHROMIUM_PATH'] = browser
    return env


def step(text, command, **options):
    print(f'- {text}', flush=True)
    result = subprocess.run([str(part) for part in command], stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            text=True, encoding='utf-8', errors='replace', **options)
    if result.returncode:
        sys.exit(f'{text} failed:\n{result.stdout[-3000:]}')


def make_venv():
    """The narrator's packages need Python 3.10 to 3.12."""
    if shutil.which('uv'):
        return ['uv', 'venv', '--quiet', '--seed', '--clear', '--python', '3.12', HOME / 'venv']
    candidates = [[sys.executable]] + [[f'python3.{minor}'] for minor in (12, 11, 10)]
    if os.name == 'nt':
        candidates += [['py', f'-3.{minor}'] for minor in (12, 11, 10)]
    for command in candidates:
        found = shutil.which(command[0])
        if not found:
            continue
        probe = subprocess.run([found, *command[1:], '-c', 'import sys; print(sys.version_info[1])'], capture_output=True, text=True)
        if probe.returncode == 0 and probe.stdout.strip() in ('10', '11', '12'):
            return [found, *command[1:], '-m', 'venv', '--clear', HOME / 'venv']
    sys.exit('Python 3.10, 3.11 or 3.12 is needed. Install one, or install uv (https://docs.astral.sh/uv/), then run setup again.')


def setup():
    missing = [name for name in ('node', 'npm', 'ffmpeg', 'ffprobe') if not shutil.which(name)]
    if missing:
        sys.exit(f'Missing: {", ".join(missing)}. Install Node.js 20 or newer (https://nodejs.org) and FFmpeg '
                 '(macOS: brew install ffmpeg, Windows: winget install Gyan.FFmpeg, Linux: your package manager), then run setup again.')
    version = subprocess.run(['node', '-p', 'process.versions.node'], capture_output=True, text=True).stdout.strip()
    if int(version.split('.')[0]) < 20:
        sys.exit(f'Node.js 20 or newer is needed, not {version}.')
    HOME.mkdir(parents=True, exist_ok=True)
    ready = HOME / 'ready'
    ready.unlink(missing_ok=True)
    print(f'Installing into {HOME}')
    step('Python environment', make_venv())
    step('Narrator packages (a few minutes)', [VENV_PYTHON, '-m', 'pip', 'install', '--disable-pip-version-check', '-r', HERE / 'requirements.txt'])
    for name in ('package.json', 'package-lock.json'):
        shutil.copyfile(HERE / name, HOME / name)
    step('Renderer packages', [shutil.which('npm'), 'ci', '--no-audit', '--no-fund', '--ignore-scripts'], cwd=HOME)
    env = environment()
    if 'CHROMIUM_PATH' not in env:
        step('Headless browser', ['node', HOME / 'node_modules/playwright-core/cli.js', 'install', 'chromium-headless-shell'], env=env)
    step('Voices', [VENV_PYTHON, '-c', 'import studio\nfor v in studio.VOCAB["voices"]: studio.speak("Huss! In this town.", v, 1.0)'], cwd=HERE, env=env)
    ready.write_text(stamp())
    print('Ready. Try: python3 town.py make examples/jump.json')


def film(command, story, output, parts):
    job = load(story)
    ready = HOME / 'ready'
    if not ready.is_file() or ready.read_text() != stamp():
        sys.exit('Run "python3 town.py setup" first (once, and again after an update).')
    suffix = '.mp4' if command == 'make' else '.jpg'
    default = Path(story).stem + ('' if command == 'make' else '-preview') + suffix
    output = Path(output or default).expanduser().resolve()
    if output.suffix.lower() != suffix:
        sys.exit(f'The output name must end in {suffix}')
    output.parent.mkdir(parents=True, exist_ok=True)
    started = time.time()
    with tempfile.TemporaryDirectory(prefix='in-this-town-') as folder:
        task = Path(folder) / 'task.json'
        task.write_text(json.dumps({'command': command, 'job': job, 'parts': parts}))
        worker = subprocess.run([str(VENV_PYTHON), str(HERE / 'studio.py'), str(task)], cwd=HERE,
                                env={**environment(), 'HF_HUB_OFFLINE': '1'}, stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, text=True, encoding='utf-8', errors='replace')
        if worker.returncode:
            sys.exit('Failed:\n' + worker.stderr[-3000:])
        result = json.loads(worker.stdout.strip().splitlines()[-1])
        shutil.move(result.pop('file'), output)
        if 'poster' in result:
            result['poster'] = str(shutil.move(result['poster'], output.with_suffix('.jpg')))
    if re.search('swiftshader|llvmpipe', result.get('renderer', ''), re.I):
        print('NOTE No graphics card was found, so rendering was slow.')
    print(json.dumps({'file': str(output), **result, 'took': round(time.time() - started, 1)}, indent=2))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest='command', required=True)
    commands.add_parser('setup')
    for name in ('check', 'preview', 'make'):
        sub = commands.add_parser(name)
        sub.add_argument('story')
        if name != 'check':
            sub.add_argument('-o', '--output')
        if name == 'make':
            sub.add_argument('--parts', type=int, choices=range(1, 13), metavar='1-12', default=min(6, max(1, (os.cpu_count() or 2) // 2)),
                             help='render processes at once; fewer use less memory')
    args = parser.parse_args()
    if args.command == 'setup':
        setup()
    elif args.command == 'check':
        load(args.story)
        print('OK')
    else:
        film(args.command, args.story, args.output, getattr(args, 'parts', 1))


if __name__ == '__main__':
    main()
