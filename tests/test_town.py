"""Checks of the story rules. No installation needed: python3 -m unittest discover tests"""
import copy
import json
from pathlib import Path
import re
import sys
import unittest

ROOT = Path(__file__).resolve().parent.parent
SKILL = ROOT / 'skills/in-this-town-video'
sys.path.insert(0, str(SKILL))
import town  # noqa: E402

STORY = json.loads((SKILL / 'examples/jump.json').read_text(encoding='utf-8'))


def problems(**change):
    story = copy.deepcopy(STORY)
    story['shots'][0].update(change)
    return town.read_story(story)[1]


class Stories(unittest.TestCase):
    def test_examples_are_clean(self):
        files = sorted((SKILL / 'examples').glob('*.json'))
        self.assertGreaterEqual(len(files), 5)
        for file in files:
            job, found, notes = town.read_story(json.loads(file.read_text(encoding='utf-8')))
            self.assertEqual((found, notes), ([], []), file.name)
            self.assertEqual(set(job), {'seconds', 'hero', 'voice', 'captions', 'story'})

    def test_mistakes_name_the_shot(self):
        for change in ({'set': 'moon'}, {'prop': '../x'}, {'move': None}, {'say': ''}, {'say': '???'}, {'say': 'a' * 201}, {'sign': 'x' * 29},
                       {'sign': '<b>'}, {'giant': 'yes'}, {'giant': True}, {'with': 'crowd'}, {'camera': 'wide'}):
            found = problems(**change)
            self.assertTrue(found and all(line.startswith('Shot 1:') for line in found), (change, found))

    def test_settings_and_length(self):
        for change in ({'voice': 'zf_x'}, {'hero': 'mayor'}, {'seconds': 45}, {'seconds': True}, {'music': 'x.mp3'}, {'shots': []}, {'seconds': 60}):
            self.assertTrue(town.read_story({**STORY, **change})[1], change)
        for value in (None, [], {}, {'shots': 'x'}, {'shots': [1]}):
            self.assertTrue(town.read_story(value)[1], value)

    def test_narration_is_plain(self):
        self.assertEqual(town.clean('It\u2019s  late \u2014 <b>very</b> late; \U0001f600ok_'), "It's late , bvery/b late, ok".replace('/', ''))

    def test_skill_lists_the_whole_vocabulary(self):
        text = (SKILL / 'SKILL.md').read_text(encoding='utf-8')
        for name, values in town.VOCAB.items():
            if name != 'version':
                for value in values:
                    self.assertTrue(re.search(rf'\b{value}\b', text), (name, value))

    def test_engine_draws_every_word(self):
        sources = {name: (SKILL / 'engine' / name).read_text(encoding='utf-8') for name in ('props.js', 'film.js', 'cast.js')}
        for file, names in (('props.js', town.VOCAB['prop'][1:]), ('film.js', town.VOCAB['set'] + town.VOCAB['cam'] + town.VOCAB['time']),
                            ('cast.js', town.VOCAB['heroes'] + town.VOCAB['who'][2:])):
            for name in names:
                self.assertRegex(sources[file], rf'(?m)^  {name}: ', (file, name))


if __name__ == '__main__':
    unittest.main()
