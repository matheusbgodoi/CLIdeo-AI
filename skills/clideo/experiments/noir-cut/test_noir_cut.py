"""Focused behavioral checks for the local experimental renderer."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

import numpy as np

from scenes import main_scene
from usecases import demo_scene

ROOT = Path(__file__).resolve().parent


class NoirCutRenderTests(unittest.TestCase):
    def test_render_is_deterministic_across_evaluation_order(self):
        for scene, frame in [(main_scene, 88), (main_scene, 241), (demo_scene, 291)]:
            with self.subTest(scene=scene.__name__, frame=frame):
                first = scene(frame, width=640).tobytes()
                scene(frame + 4, width=640)
                self.assertEqual(first, scene(frame, width=640).tobytes())

    def test_early_drawing_holds_for_two_frames(self):
        self.assertEqual(
            main_scene(80, width=640).tobytes(),
            main_scene(81, width=640).tobytes(),
        )

    def test_new_word_changes_the_title(self):
        original = np.asarray(main_scene(300, 'matheus', width=640))
        changed = np.asarray(main_scene(300, 'ideia', width=640))
        changed_pixels = np.any(original != changed, axis=2)
        self.assertGreater(int(changed_pixels.sum()), 3000)
        # The content changes while the same deterministic background stays fixed.
        np.testing.assert_array_equal(original[:100], changed[:100])

    def test_flash_returns_to_dark_on_frame_137(self):
        flash = np.asarray(main_scene(136, width=640))
        dark = np.asarray(main_scene(137, width=640))
        self.assertGreater(float(flash[:80].mean()), 230)
        self.assertLess(float(dark[:80].mean()), 15)
        self.assertGreater(int((dark.max(axis=2) > 100).sum()), 500)

    def test_maximum_width_word_stays_inside_frame(self):
        frame = np.asarray(main_scene(300, 'W' * 24, width=640))
        y, x = np.nonzero(frame.max(axis=2) > 60)
        self.assertGreater(len(x), 3000)
        self.assertGreater(int(x.min()), 20)
        self.assertLess(int(x.max()), 620)
        self.assertGreater(int(y.min()), 20)
        self.assertLess(int(y.max()), 340)

    def test_each_scene_returns_requested_rgb_dimensions(self):
        for scene in [main_scene, demo_scene]:
            for width in [320, 640, 1280]:
                with self.subTest(scene=scene.__name__, width=width):
                    frame = scene(200, width=width)
                    self.assertEqual(frame.size, (width, width * 9 // 16))
                    self.assertEqual(frame.mode, 'RGB')

    def test_cli_rejects_spacing_before_creating_output(self):
        with tempfile.TemporaryDirectory(prefix='noir-cut-test-') as directory:
            output = Path(directory) / 'invalid.png'
            for word in ['two words', ' leading', 'trailing ', '   ']:
                with self.subTest(word=word):
                    result = subprocess.run(
                        [sys.executable, str(ROOT / 'render.py'), '--word', word,
                         '--still', '8', '--out', str(output)],
                        text=True, capture_output=True, check=False,
                    )
                    self.assertEqual(result.returncode, 2)
                    self.assertIn('without spaces', result.stderr)
                    self.assertFalse(output.exists())

    def test_cli_encodes_real_h264_with_requested_dimensions(self):
        with tempfile.TemporaryDirectory(prefix='noir-cut-test-') as directory:
            output = Path(directory) / 'sample.mp4'
            result = subprocess.run(
                [sys.executable, str(ROOT / 'render.py'), '--out', str(output),
                 '--width', '320', '--frames', '2'],
                text=True, capture_output=True, check=False,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            probe = subprocess.run(
                ['ffprobe', '-v', 'error', '-select_streams', 'v:0',
                 '-show_entries', 'stream=codec_name,width,height,nb_frames,r_frame_rate,pix_fmt',
                 '-of', 'json', str(output)],
                text=True, capture_output=True, check=True,
            )
            stream = json.loads(probe.stdout)['streams'][0]
            self.assertEqual(stream['codec_name'], 'h264')
            self.assertEqual((stream['width'], stream['height']), (320, 180))
            self.assertEqual(stream['nb_frames'], '2')
            self.assertEqual(stream['r_frame_rate'], '24/1')
            self.assertEqual(stream['pix_fmt'], 'yuv420p')


if __name__ == '__main__':
    unittest.main()
