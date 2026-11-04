"""Motion calibration rejects unsupported media without replacing a prior profile."""
import gzip
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from measure_motion import reference_frames

ROOT = Path(__file__).resolve().parent


class MotionMeasurementTests(unittest.TestCase):
    def test_complete_reference_exposes_all_requested_poses(self):
        with tempfile.TemporaryDirectory(prefix='noir-motion-test-') as directory:
            source = Path(directory) / 'complete.mp4'
            subprocess.run(
                ['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i',
                 'color=c=black:s=1276x718:r=24', '-frames:v', '125',
                 '-c:v', 'libx264', '-pix_fmt', 'yuv420p', str(source)],
                check=True, capture_output=True,
            )
            poses = [(frame, image.shape[:2]) for frame, image in reference_frames(source)]
            self.assertEqual(poses, [(frame, (718, 1276)) for frame in range(0, 125, 2)])

    def test_invalid_reference_preserves_previous_profile(self):
        cases = [
            ('short', '1276x718', 24, 6, 'frame 124'),
            ('dimensions', '1280x720', 24, 1, '1276x718'),
            ('fps', '1276x718', 30, 1, '24 fps'),
            ('unreadable', None, None, None, 'Cannot open'),
        ]
        with tempfile.TemporaryDirectory(prefix='noir-motion-test-') as directory:
            directory = Path(directory)
            output = directory / 'previous-profile.json.gz'
            previous = gzip.compress(b'{"previous": "preserve this profile"}', mtime=0)
            for name, size, fps, frames, error in cases:
                with self.subTest(case=name):
                    source = directory / f'{name}.mp4'
                    if size is None:
                        source.write_text('not a video')
                    else:
                        subprocess.run(
                            ['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i',
                             f'color=c=black:s={size}:r={fps}', '-frames:v', str(frames),
                             '-c:v', 'libx264', '-pix_fmt', 'yuv420p', str(source)],
                            check=True, capture_output=True,
                        )
                    output.write_bytes(previous)
                    result = subprocess.run(
                        [sys.executable, str(ROOT / 'measure_motion.py'),
                         str(source), str(output)],
                        text=True, capture_output=True, check=False,
                    )
                    self.assertNotEqual(result.returncode, 0)
                    self.assertIn(error, result.stderr)
                    self.assertEqual(output.read_bytes(), previous)


if __name__ == '__main__':
    unittest.main()
