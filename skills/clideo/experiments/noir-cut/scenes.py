"""Noir Cut reference-shaped sequence: measured poses and reusable type choreography."""
from kit import Canvas, CREAM
from motion import draw_motion
from typography import draw_intro_letter, render_title, draw_exit

def main_scene(frame, word='matheus', width=1920):
    canvas=Canvas(frame,width,round(width*9/16))
    time=frame/24
    if frame<126:
        draw_motion(canvas)
        if frame>=122:
            # Replace the source letter's central negative-space contour before drawing our word.
            canvas.d.ellipse((850,430,1070,650),fill=CREAM)
            draw_intro_letter(canvas,time,word)
    elif frame<137:
        canvas.d.rectangle((0,0,1920,1080),fill=CREAM)
        draw_intro_letter(canvas,time,word)
    elif frame<144:
        draw_intro_letter(canvas,time,word)
    elif frame<315:
        render_title(canvas,time,word)
    else:
        draw_exit(canvas,time,word)
    return canvas.finish()
