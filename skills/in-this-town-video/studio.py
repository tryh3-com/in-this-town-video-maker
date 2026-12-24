"""Turns one checked story into narration, captions, original music and a finished MP4."""
import json
import os
from pathlib import Path
import re
import subprocess
import wave

import numpy as np

HERE = Path(__file__).parent
VOCAB = json.loads((HERE / 'vocab.json').read_text())
RATE = 24000
# The chant is three beats and ends at 1.02 s, so the narrator starts after it.
CHANT = 1.02
LEAD, TAIL = CHANT + 0.03, 0.9
BASE_SPEED = 1.0
# Kokoro swallows the first word it says. These openers take that loss and are cut off again.
OPENERS = ('Listen to this.', 'Here is a story.')
SIGN = re.compile(r"^[A-Za-z0-9 '!?.,:&-]{1,28}$")
_pipelines = {}


def check_story(value):
    """Reject anything outside the closed vocabulary: the page never sends code, URLs or paths."""
    if not isinstance(value, dict) or set(value) != {'shots'} or not isinstance(value['shots'], list):
        raise ValueError('Invalid story')
    if not 4 <= len(value['shots']) <= 40:
        raise ValueError('Invalid shot count')
    shots = []
    for raw in value['shots']:
        if not isinstance(raw, dict):
            raise ValueError('Invalid shot')
        shot = {}
        say = raw.get('say')
        if not isinstance(say, str) or not re.search(r'[A-Za-z0-9]', say) or len(say) > 240:
            raise ValueError('Invalid narration')
        shot['say'] = re.sub(r'\s+', ' ', say).strip()
        for field in ('set', 'time', 'cam', 'who', 'move', 'face', 'with', 'prop', 'fx'):
            if raw.get(field) not in VOCAB[field]:
                raise ValueError('Invalid ' + field)
            shot[field] = raw[field]
        for field, options in (('withMove', 'move'), ('withFace', 'face')):
            if raw.get(field) not in VOCAB[options]:
                raise ValueError('Invalid ' + field)
            shot[field] = raw[field]
        for field in ('giant', 'hit'):
            if not isinstance(raw.get(field), bool):
                raise ValueError('Invalid ' + field)
            shot[field] = raw[field]
        sign = raw.get('sign')
        if sign is not None and (not isinstance(sign, str) or not SIGN.match(sign)):
            raise ValueError('Invalid sign')
        shot['sign'] = sign
        shots.append(shot)
    if not shots[-1]['say'].endswith(('.', '!', '?')):
        shots[-1]['say'] += '.'
    return shots


def pipeline():
    if 'en' not in _pipelines:
        from kokoro import KPipeline
        _pipelines['en'] = KPipeline(lang_code='a', repo_id='hexgrad/Kokoro-82M', device='cpu')
    return _pipelines['en']


def speak(text, voice, speed):
    """Kokoro audio plus its own word times, so captions never drift from the voice."""
    audio, words, offset = [], [], 0.0
    for result in pipeline()(text, voice=voice, speed=speed, split_pattern=None):
        chunk = np.asarray(result.audio, dtype=np.float32)
        glue = False
        for token in result.tokens or []:
            spoken = re.search(r'\w', token.text)
            if spoken and token.start_ts is not None and token.end_ts is not None:
                start, end = offset + token.start_ts, offset + token.end_ts
                if glue and words:
                    words[-1]['w'] += token.text
                    words[-1]['end'] = end
                else:
                    words.append({'w': token.text, 'start': start, 'end': end})
            elif words:
                words[-1]['w'] += token.text
            glue = not token.whitespace
        audio.append(chunk)
        offset += len(chunk) / RATE
    if not words:
        raise ValueError('The narrator returned no words')
    samples = np.concatenate(audio)
    first, last = max(0.0, words[0]['start'] - 0.04), min(len(samples) / RATE, words[-1]['end'] + 0.1)
    for word in words:
        word['start'] -= first
        word['end'] -= first
    return samples[int(first * RATE):int(last * RATE)], words


def sentences(shots):
    groups, current = [], []
    for index, shot in enumerate(shots):
        current.append(index)
        if shot['say'].endswith(('.', '!', '?')) or index == len(shots) - 1:
            groups.append(current)
            current = []
    return groups


def letters(text):
    return len(re.sub(r'[\W_]+', '', text))


def quiet_point(samples, start, end):
    """Where to cut between two words: the end of the calmest stretch, and whether it is truly silent."""
    window = int(0.03 * RATE)
    power = np.convolve(samples ** 2, np.ones(window) / window, mode='same')
    level = np.sqrt(np.maximum(power, 0)) / (np.sqrt(np.mean(samples ** 2)) + 1e-9)
    low, high = max(0, int(start * RATE)), min(len(samples), int(end * RATE))
    lowest = point = low + int(np.argmin(level[low:high]))
    limit = max(0.05, level[lowest] * 1.2)
    while point + 1 < high and level[point + 1] <= limit:
        point += 1
    return max(lowest, point - int(0.02 * RATE)), bool(level[lowest] < 0.06)


def read_batch(texts, voice, speed):
    """Reads sentences in one breath and splits them: [(audio, words, ends in silence)]."""
    for opener in OPENERS:
        samples, words = speak(' '.join([opener, *texts]), voice, speed)
        # Match words to sentences by their letters: numbers and abbreviations carry their own dots.
        parts, targets = [[]], [letters(text) for text in (opener, *texts)]
        seen = 0
        for word in words:
            if seen >= targets[len(parts) - 1] and len(parts) < len(targets):
                parts.append([])
                seen = 0
            parts[-1].append(word)
            seen += letters(word['w'])
        if len(parts) != len(targets):
            raise ValueError('The narrator skipped a sentence')
        cuts = [quiet_point(samples, before[-1]['end'] - 0.05, after[0]['start'] + 0.12) for before, after in zip(parts, parts[1:])]
        if cuts[0][1]:
            break
    edges, takes = [point for point, _ in cuts] + [len(samples)], []
    for index, part in enumerate(parts[1:]):
        first = edges[index] / RATE
        for word in part:
            word['start'], word['end'] = max(0.0, word['start'] - first), max(0.02, word['end'] - first)
        silent = index == len(texts) - 1 or cuts[index + 1][1]
        takes.append((samples[edges[index]:edges[index + 1]], part, silent))
    return takes


def narrate(shots, voice, seconds):
    groups = sentences(shots)
    texts = [' '.join(shots[i]['say'] for i in group) for group in groups]
    # Kokoro splits long text on its own, and each split would swallow a word again.
    batches = [[]]
    for text in texts:
        if batches[-1] and sum(map(len, batches[-1])) + len(text) > 300:
            batches.append([])
        batches[-1].append(text)
    # The chant returns once, when the music stops. The narrator waits for it.
    hit = next((n for n, group in enumerate(groups) if n and shots[group[0]]['hit']), None)

    def perform(speed):
        return [take for batch in batches for take in read_batch(batch, voice, speed)]

    room = seconds - LEAD - TAIL - (CHANT if hit else 0)
    length = lambda takes: sum(len(audio) for audio, _, _ in takes) / RATE
    takes = perform(BASE_SPEED)
    speed = float(np.clip(BASE_SPEED * length(takes) / room, 0.95, 1.38))
    if abs(speed - BASE_SPEED) > 0.03:
        takes = perform(speed)
    # Pauses take up what the voice leaves over, and only fall where the voice is silent.
    pauses = [silent and n + 1 != hit for n, (_, _, silent) in enumerate(takes[:-1])]
    gap = float(np.clip((room - length(takes)) / max(1, sum(pauses)), 0.0, 0.45))
    clock, pieces, words, cuts, chants = LEAD, [np.zeros(int(LEAD * RATE), np.float32)], [], [], [0.0]
    for number, (group, (audio, spoken_words, _)) in enumerate(zip(groups, takes)):
        if number == hit:
            cuts.append((clock, group[0]))
            chants.append(clock)
            pieces.append(np.zeros(int(CHANT * RATE), np.float32))
            clock += CHANT
        # Shots cut on the first spoken letter of their own phrase.
        starts, total = [], 0
        for index in group:
            if number != hit or index != group[0]:
                starts.append((total, index))
            total += letters(shots[index]['say'])
        seen = 0
        for word in spoken_words:
            while starts and seen >= starts[0][0] - 1:
                cuts.append((clock + word['start'] - 0.08, starts.pop(0)[1]))
            words.append({'w': word['w'], 't': round(clock + word['start'], 3), 'd': round(word['end'] - word['start'], 3)})
            seen += letters(word['w'])
        for _, index in starts:
            cuts.append((clock + spoken_words[-1]['end'] - 0.05, index))
        pause = int(gap * RATE) if number < len(pauses) and pauses[number] else 0
        pieces += [audio, np.zeros(pause, np.float32)]
        clock += (len(audio) + pause) / RATE
    duration = round(clock + TAIL, 3)
    voice_track = np.concatenate(pieces)
    voice_track = np.pad(voice_track, (0, max(0, int(duration * RATE) - len(voice_track))))[:int(duration * RATE)]
    timeline_cuts = []
    for t, index in cuts:
        # Two cuts can never share a frame.
        t = max(t, timeline_cuts[-1]['t'] + 0.2 if timeline_cuts else 0)
        timeline_cuts.append({**{k: v for k, v in shots[index].items() if k != 'say'}, 't': round(t, 3)})
    timeline_cuts[0]['t'] = 0
    return voice_track, {'duration': duration, 'words': words, 'cuts': timeline_cuts, 'chants': chants}


def score(timeline):
    """Original drum loop, bass, bell melody and hits, synthesised from scratch for every video."""
    seconds = timeline['duration']
    total, beat, rng = int(seconds * RATE), 60 / 100, np.random.default_rng(7)

    def shape(n, attack=0.005, release=0.2):
        t = np.arange(n) / RATE
        return np.minimum(1, t / attack) * np.exp(-t / release)

    def add(buffer, start, sound, gain):
        i = int(start * RATE)
        if 0 <= i < total:
            sound = sound[:total - i]
            buffer[i:i + len(sound)] += sound * gain

    def note(midi, length, kind, release):
        n = int(length * RATE)
        phase = np.arange(n) / RATE * 440 * 2 ** ((midi - 69) / 12)
        wave_ = 2 * (phase % 1) - 1 if kind == 'saw' else np.sin(2 * np.pi * phase) + 0.25 * np.sin(6 * np.pi * phase)
        return wave_ * shape(n, 0.008, release)

    def kick():
        n = int(0.35 * RATE)
        return np.sin(2 * np.pi * np.cumsum(50 + 90 * np.exp(-np.arange(n) / RATE * 30)) / RATE) * shape(n, 0.002, 0.12)

    def noise(length, release):
        n = int(length * RATE)
        return np.diff(rng.standard_normal(n), prepend=0) * shape(n, 0.001, release)

    music = np.zeros(total)
    chords = [(57, 60, 64), (53, 57, 60), (48, 52, 55), (55, 59, 62)]
    tune = [0, 2, 1, 2, 0, 1, 2, 1]
    for b in range(int(seconds / beat) + 1):
        t, chord = b * beat, chords[(b // 4) % 4]
        add(music, t, kick(), 0.8)
        if b % 2:
            add(music, t, noise(0.18, 0.05), 0.35)
        for half in range(2):
            add(music, t + half * beat / 2, noise(0.05, 0.014), 0.16)
            add(music, t + half * beat / 2, note(chord[tune[(b * 2 + half) % 8]] + 12, 0.5, 'sine', 0.16), 0.2)
        add(music, t, note(chord[0] - 24, beat * 0.9, 'saw', 0.24), 0.28)
    effects, gate, cuts = np.zeros(total), np.ones(total), timeline['cuts']
    for i, cut in enumerate(cuts):
        end = cuts[i + 1]['t'] if i + 1 < len(cuts) else seconds
        if cut['hit']:  # the music stops dead under the bad-news line
            gate[int(cut['t'] * RATE):int(end * RATE)] = 0
            n = int(0.9 * RATE)
            boom = np.sin(2 * np.pi * np.cumsum(40 + 120 * np.exp(-np.arange(n) / RATE * 8)) / RATE) * shape(n, 0.002, 0.35)
            add(effects, cut['t'], boom, 0.9)
        elif i:
            n = int(0.26 * RATE)
            sweep = rng.standard_normal(n) * np.hanning(n)
            add(effects, max(0, cut['t'] - 0.14), np.convolve(sweep, np.ones(9) / 9, mode='same'), 0.16)
    music *= np.convolve(gate, np.ones(480) / 480, mode='same')
    level = lambda x: x / (np.max(np.abs(x)) + 1e-9) * 0.9
    return level(music), level(effects) if effects.any() else effects


def chant(times, total):
    """The breathy three-beat chant, spoken by our own narrators at three pitches."""
    takes = [speak('Huss!', name, speed)[0] for name, speed in (('am_michael', 1.0), ('am_puck', 1.1), ('af_bella', 1.05))]
    track = np.zeros(total)
    for start in times:
        for beat in range(3):
            for take in takes:
                i = int((start + beat * 0.3) * RATE)
                part = take[:int(0.42 * RATE)][:max(0, total - i)]
                track[i:i + len(part)] += part * 0.5
    return track


def save_wav(path, samples):
    with wave.open(str(path), 'wb') as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(RATE)
        out.writeframes((np.clip(samples, -1, 1) * 32767).astype('<i2').tobytes())


def run(command, timeout, **options):
    result = subprocess.run(command, capture_output=True, text=True, timeout=timeout, **options)
    if result.returncode:
        raise RuntimeError(f'{Path(command[0]).name} failed: {(result.stderr or result.stdout)[-600:]}')
    return result.stdout


def plan(job, folder):
    """Narrates the story and writes timeline.json: every word and every cut with its time."""
    voice, timeline = narrate(check_story(job['story']), job['voice'], job['seconds'])
    timeline.update(hero=job['hero'], captions=job['captions'])
    (Path(folder) / 'timeline.json').write_text(json.dumps(timeline))
    return voice, timeline


def contact_sheet(job, folder, columns=5):
    """One still per shot, in reading order, before spending time on the full render."""
    folder = Path(folder).resolve()
    _, timeline = plan(job, folder)
    ends = [cut['t'] for cut in timeline['cuts'][1:]] + [timeline['duration']]
    middles = [round((cut['t'] + end) / 2, 3) for cut, end in zip(timeline['cuts'], ends)]
    run(['node', 'render.mjs', '--timeline', str(folder / 'timeline.json'), '--snap', ','.join(map(str, middles)),
         '--w', '324', '--h', '576', '--out', str(folder / 'stills')], 600, cwd=HERE)
    rows = -(-len(middles) // columns)
    run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(folder / 'stills' / 'snap%02d.jpg'),
         '-vf', f'tile={columns}x{rows}:padding=6:color=white', '-frames:v', '1', '-q:v', '3', str(folder / 'sheet.jpg')], 60)
    return {'sheet': folder / 'sheet.jpg', 'seconds': timeline['duration'], 'shots': len(middles)}


def produce(job, folder, parts=6, size=(1080, 1920), timeout=3600):
    """Returns the paths and measurements of a finished video."""
    folder = Path(folder).resolve()
    voice, timeline = plan(job, folder)
    renders = [subprocess.Popen(
        ['node', 'render.mjs', '--timeline', str(folder / 'timeline.json'), '--part', f'{i}/{parts}',
         '--w', str(size[0]), '--h', str(size[1]), '--out', str(folder / f'{i}.mp4')],
        cwd=HERE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) for i in range(parts)]
    try:
        music, effects = score(timeline)
        save_wav(folder / 'voice.wav', voice)
        save_wav(folder / 'music.wav', music)
        save_wav(folder / 'effects.wav', effects)
        save_wav(folder / 'chant.wav', chant(timeline['chants'], len(music)))
        run(['ffmpeg', '-y', '-loglevel', 'error', *sum((['-i', str(folder / f'{n}.wav')] for n in ('voice', 'music', 'effects', 'chant')), []),
             '-filter_complex',
             '[0:a]asplit=2[v][k];[1:a]volume=0.3[m];[m][k]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=300[d];'
             '[2:a]volume=0.5[e];[3:a]volume=0.55[h];[v][d][e][h]amix=inputs=4:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]',
             '-map', '[a]', '-ac', '2', '-c:a', 'aac', '-b:a', '160k', str(folder / 'mix.m4a')], 60)
        logs = [process.communicate(timeout=timeout)[0] for process in renders]
    finally:
        for process in renders:
            if process.poll() is None:
                process.kill()
    for process, log in zip(renders, logs):
        if process.returncode:
            raise RuntimeError('Render failed: ' + log[-600:])
    (folder / 'parts.txt').write_text(''.join(f"file '{i}.mp4'\n" for i in range(parts)))
    final, poster = folder / 'video.mp4', folder / 'poster.jpg'
    run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', str(folder / 'parts.txt'),
         '-i', str(folder / 'mix.m4a'), '-map', '0:v', '-map', '1:a', '-c', 'copy', '-shortest', '-movflags', '+faststart', str(final)], 60)
    run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', '1', '-i', str(final), '-frames:v', '1', '-vf', 'scale=540:-2', '-q:v', '3', str(poster)], 30)
    probe = json.loads(run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,width,height,nb_frames:format=duration', '-of', 'json', str(final)], 30))
    video = next(s for s in probe['streams'] if s['codec_type'] == 'video')
    if (video['width'], video['height']) != tuple(size) or not any(s['codec_type'] == 'audio' for s in probe['streams']):
        raise RuntimeError('Finished file has the wrong shape')
    if int(video['nb_frames']) != round(timeline['duration'] * 30):
        raise RuntimeError('Finished file has missing frames')
    return {'video': final, 'poster': poster, 'width': video['width'], 'height': video['height'],
            'seconds': round(float(probe['format']['duration']), 2), 'frames': int(video['nb_frames']),
            'renderer': json.loads(logs[0].strip().splitlines()[-1])['gl']}


if __name__ == '__main__':  # started by town.py, which has already checked the story
    import sys
    task = Path(sys.argv[1])
    order = json.loads(task.read_text())
    if order['command'] == 'preview':
        done = contact_sheet(order['job'], task.parent)
        done['file'] = done.pop('sheet')
    else:
        done = produce(order['job'], task.parent, parts=order['parts'])
        done['file'] = done.pop('video')
    print(json.dumps(done, default=str))
