"""Regression checks for nested colored islands in the measured title."""
import unittest
import numpy as np
from scenes import main_scene

class MeasuredTypographyTests(unittest.TestCase):
    def test_smiley_keeps_yellow_eye_islands_inside_yellow_ring(self):
        image=np.asarray(main_scene(276,width=1276)).astype(float)
        for x,y in [(512,349),(525,349)]:
            with self.subTest(eye=(x,y)):
                red,green,blue=image[y,x]
                self.assertGreater(red,150)
                self.assertGreater(green,100)
                self.assertLess(blue,green*.7)

if __name__=='__main__':unittest.main()
