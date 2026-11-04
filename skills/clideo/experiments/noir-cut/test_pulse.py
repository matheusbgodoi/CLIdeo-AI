"""Behavioral checks for the original PULSO film and its sound generator."""
import unittest
import numpy as np
from pulse import pulse_scene,hero_shape
from sound_pulse import compose_pulse,SR


class PulseTests(unittest.TestCase):
    def test_frames_are_deterministic_across_order(self):
        for frame in [20,100,180,240,280,350]:
            original=pulse_scene(frame,width=640).tobytes()
            pulse_scene(frame+12,width=640)
            self.assertEqual(original,pulse_scene(frame,width=640).tobytes())

    def test_hero_geometry_changes_every_pose_in_active_passages(self):
        for time in [.5,1.9,2.7,4.1,4.8,6.4,7.9,8.8,9.7]:
            with self.subTest(time=time):
                displacement=np.linalg.norm(hero_shape(time)-hero_shape(time+2/24),axis=1)
                self.assertGreater(float(np.median(displacement)),1)

    def test_title_changes_with_word_and_output_is_rgb_16_by_9(self):
        original=pulse_scene(300,width=640)
        other=pulse_scene(300,word='energia',width=640)
        self.assertEqual(original.size,(640,360));self.assertEqual(original.mode,'RGB')
        self.assertNotEqual(original.tobytes(),other.tobytes())

    def test_reveal_hits_frame_256_with_two_frame_paper_inversion(self):
        before=np.asarray(pulse_scene(254,width=640))
        attack=np.asarray(pulse_scene(256,width=640))
        following=np.asarray(pulse_scene(258,width=640))
        self.assertLess(float(before[:70].mean()),30)
        self.assertGreater(float(attack[:70].mean()),230)
        self.assertLess(float(following[:70].mean()),30)

    def test_sound_stems_duration_silence_and_determinism(self):
        mix,sfx,bed,_=compose_pulse()
        self.assertEqual(mix.shape,(16*SR,2))
        self.assertLess(float(np.max(abs(mix))),1)
        np.testing.assert_allclose(mix,sfx+bed,atol=1e-12)
        self.assertEqual(float(np.max(abs(mix[round(10.325*SR):round(10.65*SR)]))),0)
        np.testing.assert_array_equal(mix,compose_pulse()[0])

if __name__=='__main__':unittest.main()
