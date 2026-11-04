"""Behavioral checks for V2 contour motion, material cadence and narrative morphs."""
import unittest
import numpy as np
from kit import Canvas
from motion import draw_motion
from scenes import main_scene
from story import thread_curve, story_scene

class OrganicMotionTests(unittest.TestCase):
    def test_reference_stroke_converges_toward_the_nucleus(self):
        # Independently tracked blue daub: center971,249→825,297 atsource1276×718.
        centroids=[]
        for frame,cx,cy in [(72,971,249),(74,825,297)]:
            c=Canvas(frame,1276,718);draw_motion(c)
            image=np.asarray(c.finish()).astype(float)
            x0,x1=cx-60,cx+60;y0,y1=cy-40,cy+40
            crop=image[y0:y1,x0:x1]
            blue=(crop[:,:,2]>45)&(crop[:,:,2]>crop[:,:,0]*1.5)
            y,x=np.nonzero(blue)
            self.assertGreater(len(x),60)
            centroids.append(np.array([x.mean()+x0,y.mean()+y0]))
        radii=[np.linalg.norm(c-[638,359]) for c in centroids]
        self.assertGreater(radii[0]-radii[1],90)

    def test_pose_change_changes_star_silhouette(self):
        masks=[]
        for frame in [48,66]:
            c=Canvas(frame,640,360);draw_motion(c)
            im=np.asarray(c.finish())[110:250,250:390]
            masks.append(im.min(axis=2)>180)
        self.assertGreater(masks[0].sum(),masks[1].sum()*2)

    def test_paper_texture_holds_then_changes(self):
        first=np.asarray(main_scene(304,width=320))[:70].astype(float)
        held=np.asarray(main_scene(305,width=320))[:70].astype(float)
        changed=np.asarray(main_scene(308,width=320))[:70].astype(float)
        corr=lambda a,b:np.corrcoef(a.mean(axis=2).ravel(),b.mean(axis=2).ravel())[0,1]
        self.assertGreater(corr(first,held),.90)
        self.assertLess(corr(first,changed),.8)

    def test_story_morph_changes_geometry_not_just_position(self):
        a,_=thread_curve(3);b,_=thread_curve(5.5)
        la=np.linalg.norm(np.diff(a,axis=0),axis=1)
        lb=np.linalg.norm(np.diff(b,axis=0),axis=1)
        self.assertGreater(np.mean(abs(la-lb)),1)
        self.assertEqual(story_scene(440,width=320).size,(320,180))

    def test_original_story_is_seekable_and_deterministic(self):
        frame=story_scene(280,width=320).tobytes()
        story_scene(360,width=320)
        self.assertEqual(frame,story_scene(280,width=320).tobytes())

    def test_story_maximum_width_word_stays_inside_frame(self):
        image=np.asarray(story_scene(460,'W'*24,width=640))
        y,x=np.nonzero(image.max(axis=2)>60)
        self.assertGreater(len(x),3000)
        self.assertGreater(int(x.min()),20)
        self.assertLess(int(x.max()),620)
        self.assertGreater(int(y.min()),20)
        self.assertLess(int(y.max()),340)

if __name__=='__main__':unittest.main()
