"""Original deterministic drawing primitives for Clideo's approved motion families."""
import math
import os
import unicodedata
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFilter, ImageFont
except ImportError as error:
    raise RuntimeError('Pillow is missing. Run clideo setup to install the pinned rendering dependencies.') from error

EFFECTS = {'search-answer', 'search-bar', 'neon-check', 'social-comments', 'text-entrance'}
PALETTES = {
    'dark': {'background':'#10131b','foreground':'#fafbff','accent':'#f34949','surface':'#252c3b','muted':'#b7c0d0'},
    'light': {'background':'#f0f4f5','foreground':'#15191e','accent':'#df3444','surface':'#ffffff','muted':'#65717b'},
}

def number(value, name, low, high, integer=False):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise ValueError(f'{name} must be a finite number')
    if not low <= value <= high or (integer and int(value) != value):
        raise ValueError(f'{name} must be {"an integer " if integer else ""}between {low} and {high}')
    return int(value) if integer else value

def content(value, name, maximum=500):
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f'{name} must be nonempty text')
    value = unicodedata.normalize('NFC', value.strip())
    if len(value) > maximum or any(ord(c) < 32 and c != '\n' for c in value):
        raise ValueError(f'{name} must contain at most {maximum} printable characters')
    return value

def rectangle(value, name, width, height):
    if not isinstance(value, dict) or set(value) != {'x','y','width','height'}:
        raise ValueError(f'{name} requires x, y, width and height')
    result = {key:number(value[key], f'{name}.{key}', 0 if key in ('x','y') else 1,
                         width if key in ('x','width') else height, True) for key in value}
    if result['x'] + result['width'] > width or result['y'] + result['height'] > height:
        raise ValueError(f'{name} must stay inside the output frame')
    return result

def validate_spec(raw):
    if not isinstance(raw, dict):
        raise ValueError('spec must be a JSON object')
    supported = {'effect','width','height','fps','duration','slot','reservedRects','fontPath','theme','query','results','text','comments'}
    if set(raw) - supported:
        raise ValueError('Unknown spec field(s): ' + ', '.join(sorted(set(raw) - supported)))
    spec = dict(raw)
    if spec.get('effect') not in EFFECTS:
        raise ValueError('effect must be one of: ' + ', '.join(sorted(EFFECTS)))
    for field,default in [('width',1080),('height',1920)]:
        spec[field] = number(spec.get(field, default), field, 160, 3840, True)
        if spec[field] % 2:
            raise ValueError(f'{field} must be even for H.264 yuv420p')
    spec['fps'] = number(spec.get('fps',30),'fps',1,60,True)
    spec['duration'] = number(spec.get('duration',6),'duration',.5,30)
    spec['frames'] = round(spec['duration'] * spec['fps'])
    if spec['frames'] < 2:
        raise ValueError('duration and fps must produce at least two frames')
    spec['duration'] = spec['frames'] / spec['fps']
    default = {'x':round(spec['width']/9),'y':round(spec['height']*440/1920),
               'width':round(spec['width']*2/3),'height':round(spec['height']*460/1920)}
    spec['slot'] = rectangle(spec.get('slot',default),'slot',spec['width'],spec['height'])
    reserved = spec.get('reservedRects',[])
    if not isinstance(reserved,list):
        raise ValueError('reservedRects must be an array of rectangles')
    s = spec['slot']
    for index,item in enumerate(reserved):
        r = rectangle(item,f'reservedRects[{index}]',spec['width'],spec['height'])
        if s['x'] < r['x']+r['width'] and r['x'] < s['x']+s['width'] and s['y'] < r['y']+r['height'] and r['y'] < s['y']+s['height']:
            raise ValueError(f'slot overlaps reservedRects[{index}]; place it clear of the measured face/captions')
    default_theme = 'light' if spec['effect'] in ('search-bar','social-comments') else 'dark'
    theme = spec.get('theme',default_theme)
    if isinstance(theme,str):
        if theme not in PALETTES: raise ValueError('theme must be dark, light or a color object')
        colors = dict(PALETTES[theme])
    elif isinstance(theme,dict):
        if set(theme) - set(PALETTES['dark']): raise ValueError('Unknown theme color field')
        colors = {**PALETTES[default_theme],**theme}
    else: raise ValueError('theme must be dark, light or a color object')
    for key,value in colors.items():
        if not isinstance(value,str) or len(value)!=7 or value[0]!='#': raise ValueError(f'theme.{key} must be #RRGGBB')
        try:int(value[1:],16)
        except ValueError:raise ValueError(f'theme.{key} must be #RRGGBB') from None
    spec['colors'] = colors
    if 'fontPath' in spec and (not isinstance(spec['fontPath'],str) or not Path(spec['fontPath']).is_file()):
        raise ValueError('fontPath must name an existing readable TrueType/OpenType font file')
    effect = spec['effect']
    if effect.startswith('search-'):
        spec['query'] = content(spec.get('query'),'query',180)
    if effect == 'search-answer':
        results = spec.get('results')
        if not isinstance(results,list) or not 1 <= len(results) <= 3: raise ValueError('results requires 1 to 3 objects')
        spec['results'] = []
        for index,item in enumerate(results):
            if not isinstance(item,dict) or set(item)-{'title','detail'}:raise ValueError(f'results[{index}] requires title and optional detail')
            entry = {'title':content(item.get('title'),f'results[{index}].title',140)}
            if 'detail' in item:entry['detail']=content(item['detail'],f'results[{index}].detail',220)
            spec['results'].append(entry)
    if effect in ('neon-check','text-entrance'):
        spec['text'] = content(spec.get('text'),'text',400)
    if effect == 'social-comments':
        comments=spec.get('comments')
        if not isinstance(comments,list) or not 1 <= len(comments) <= 3: raise ValueError('comments requires 1 to 3 objects')
        spec['comments']=[]
        for index,item in enumerate(comments):
            if not isinstance(item,dict) or set(item)-{'author','text','likes'}:raise ValueError(f'comments[{index}] requires author/text and optional likes')
            entry={'author':content(item.get('author'),f'comments[{index}].author',80),'text':content(item.get('text'),f'comments[{index}].text',300)}
            if 'likes' in item:entry['likes']=number(item['likes'],f'comments[{index}].likes',0,999999999,True)
            spec['comments'].append(entry)
    return spec

def font_file(explicit=None, bold=False):
    if explicit: return explicit
    candidates = [
        '/System/Library/Fonts/Supplemental/Arial Bold.ttf' if bold else '/System/Library/Fonts/Supplemental/Arial.ttf',
        '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
        '/System/Library/Fonts/Supplemental/Arial.ttf',
        '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
        '/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf',
        str(Path(os.environ.get('WINDIR','C:/Windows'))/'Fonts'/'arial.ttf'),
    ]
    for path in candidates:
        if Path(path).is_file(): return path
    raise ValueError('No supported system font found; set fontPath to a readable .ttf/.otf with Portuguese glyphs')

def ease(value):
    value=max(0,min(1,value))
    return 1-(1-value)**3

class TextBlock:
    def __init__(self,text,font_path,width,height,maximum,minimum):
        draw=ImageDraw.Draw(Image.new('RGB',(1,1)))
        for size in range(max(1,int(maximum)),max(1,int(minimum))-1,-1):
            font=ImageFont.truetype(font_path,size)
            lines=[];offsets=[];paragraph_offset=0
            for paragraph in text.split('\n'):
                start=0
                if not paragraph:
                    lines.append('');offsets.append(paragraph_offset)
                while start<len(paragraph):
                    low=start+1;high=len(paragraph);end=start
                    while low<=high:
                        middle=(low+high)//2
                        if draw.textlength(paragraph[start:middle],font=font)<=width:
                            end=middle;low=middle+1
                        else:high=middle-1
                    if end==start:raise ValueError('slot is too narrow for the selected font')
                    if end<len(paragraph):
                        spaces=[index for index in range(start,end) if paragraph[index].isspace()]
                        if spaces and spaces[-1]>start:end=spaces[-1]
                    lines.append(paragraph[start:end].rstrip())
                    offsets.append(paragraph_offset+start)
                    start=end
                    while start<len(paragraph) and paragraph[start].isspace():start+=1
                paragraph_offset+=len(paragraph)+1
            line_height=math.ceil(size*1.26)
            if len(lines)*line_height<=height:
                self.font,self.lines,self.line_height=font,lines,line_height
                self.offsets=offsets
                self.width,self.height=width,len(lines)*line_height
                return
        raise ValueError('Text does not fit the slot at a readable size; shorten it or enlarge slot')

    def paint(self,canvas,x,y,color,align='left',text=None):
        draw=ImageDraw.Draw(canvas)
        count=len(text) if text is not None else None
        for line,start in zip(self.lines,self.offsets):
            shown=line if count is None else line[:max(0,count-start)]
            offset=(self.width-draw.textlength(line,font=self.font))/2 if align=='center' else 0
            draw.text((x+offset,y),shown,font=self.font,fill=color,anchor='lt')
            y+=self.line_height

class MotionScene:
    def __init__(self,raw):
        self.spec=validate_spec(raw)
        self.slot=self.spec['slot'];self.w=self.slot['width'];self.h=self.slot['height']
        self.scale=self.w/720;self.colors=self.spec['colors'];self.font=font_file(self.spec.get('fontPath'),self.spec['effect'] in ('neon-check','text-entrance'))
        self.effect=self.spec['effect'];self.blocks={}
        self.pad=max(4,round(30*self.scale))
        self.prepare()

    def block(self,key,text,width,height,max_size=46,min_size=22):
        self.blocks[key]=TextBlock(text,self.font,width,height,max_size*self.scale,min_size*self.scale)
        return self.blocks[key]

    def prepare(self):
        p=self.pad;w=self.w;h=self.h
        if self.effect.startswith('search-'):
            self.bar_h=round(min(h*.35,116*self.scale))
            if self.bar_h < 24*self.scale:raise ValueError('slot is too short for search controls')
            self.bar_y=round(h*.08) if self.effect=='search-answer' else round((h-self.bar_h)/2)
            self.block('query',self.spec['query'],w-4*p,self.bar_h-2*p*.4,42,22)
            if self.effect=='search-answer':
                self.rows=len(self.spec['results']);self.row_y=self.bar_y+self.bar_h+p*.7
                self.row_h=(h-self.row_y-p)/self.rows
                for i,item in enumerate(self.spec['results']):
                    self.block(f'title{i}',item['title'],w-2*p,self.row_h*(.45 if 'detail' in item else .8),34,20)
                    if 'detail' in item:self.block(f'detail{i}',item['detail'],w-2*p,self.row_h*.42,25,18)
        elif self.effect=='social-comments':
            self.row_h=(h-2*p)/len(self.spec['comments'])
            for i,item in enumerate(self.spec['comments']):
                metadata_width=max(2*p,14*self.scale*len(str(item.get('likes',''))))
                text_width=w-2*p-metadata_width
                self.block(f'author{i}',item['author'],text_width,self.row_h*.25,26,18)
                self.block(f'comment{i}',item['text'],text_width,self.row_h*.59,30,20)
        else:
            self.block('text',self.spec['text'],w-2*p,h*.62,82 if self.effect=='neon-check' else 64,28)

    def event(self,kind,progress,**fields):
        frame=min(self.spec['frames']-1,max(0,round(progress*(self.spec['frames']-1))))
        return {'type':kind,'frame':frame,'at':frame/self.spec['fps'],'progress':frame/(self.spec['frames']-1),**fields}

    def events(self):
        events=[self.event('reveal',0 if self.effect=='social-comments' else .04,target='scene')]
        if self.effect.startswith('search-'):
            query=self.spec['query']
            start=self.event('typing',.12,target='query')
            end=self.event('typing',.48)
            start['durationS']=(end['frame']-start['frame'])/self.spec['fps']
            events.append(start)
            events.append(self.event('click',.52,target='search'))
            if self.effect=='search-answer':events += [self.event('reveal',.58+i*.1,target=f'result:{i}') for i in range(len(self.spec['results']))]
        elif self.effect=='social-comments':events += [self.event('reveal',0 if i==0 else .16+i*.15,target=f'comment:{i}') for i in range(len(self.spec['comments']))]
        elif self.effect=='neon-check':events.append(self.event('reveal',.23,target='check'))
        else:events.append(self.event('reveal',.15,target='text'))
        return {'version':1,'effect':self.effect,'fps':self.spec['fps'],'duration':self.spec['duration'],'events':sorted(events,key=lambda e:e['frame'])}

    def search(self,canvas,t,index):
        p=self.pad;w=self.w;bh=self.bar_h;by=self.bar_y;colors=self.colors
        shadow=Image.new('RGBA',(w,self.h))
        ImageDraw.Draw(shadow).rounded_rectangle((p/3,by+p*.3,w-p/3,by+bh+p*.3),radius=bh*.28,fill=(0,0,0,40))
        canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(max(1,12*self.scale))))
        bar=Image.new('RGBA',(w,self.h));d=ImageDraw.Draw(bar)
        d.rounded_rectangle((p/3,by,w-p/3,by+bh),radius=bh*.28,fill=colors['surface'])
        mid=by+bh/2;radius=max(3,11*self.scale);cx=p*1.1
        d.ellipse((cx-radius,mid-radius,cx+radius,mid+radius),outline=colors['muted'],width=max(1,round(3*self.scale)))
        d.line((cx+radius*.7,mid+radius*.7,cx+radius*1.7,mid+radius*1.7),fill=colors['muted'],width=max(1,round(3*self.scale)))
        cancel=w-p*1.2;cr=radius
        d.ellipse((cancel-cr,mid-cr,cancel+cr,mid+cr),fill=colors['muted'])
        for flip in [-1,1]:d.line((cancel-cr*.45,mid+flip*cr*.45,cancel+cr*.45,mid-flip*cr*.45),fill=colors['surface'],width=max(1,round(2*self.scale)))
        query=self.spec['query'];count=min(len(query),max(0,int((t-.12)/.36*len(query))))
        block=self.blocks['query'];tx=2*p;ty=by+(bh-block.height)/2
        block.paint(bar,tx,ty,colors['foreground'],text=query[:count])
        if .12<t<.56 and int(t*self.spec['duration']*2)%2==0:
            # Follow the current wrapped line without changing the final layout.
            row=max(index for index,start in enumerate(block.offsets) if start<=count)
            line=block.lines[row];visible=max(0,count-block.offsets[row])
            cursor=tx+d.textlength(line[:visible],font=block.font)
            d.line((cursor,ty+row*block.line_height,cursor,ty+row*block.line_height+block.font.size),fill=colors['foreground'],width=max(1,round(2*self.scale)))
        pointer_x=w*.72;pointer_y=by+bh*.88
        if .4<t<.7:
            size=20*self.scale
            d.polygon([(pointer_x,pointer_y),(pointer_x,pointer_y+size),(pointer_x+size*.3,pointer_y+size*.7),(pointer_x+size*.7,pointer_y+size*.9),(pointer_x+size*.85,pointer_y+size*.65)],fill=colors['foreground'])
        click_frame=self.event('click',.52)['frame']
        elapsed=index-click_frame
        press_frames=max(2,round(self.spec['fps']*.22))
        if 0<=elapsed<press_frames:
            radius=(10+30*elapsed/press_frames)*self.scale
            d.ellipse((pointer_x-radius,pointer_y-radius,pointer_x+radius,pointer_y+radius),outline=self.colors['accent'],width=max(2,round(3*self.scale)))
            if elapsed<max(1,press_frames//3):
                d.ellipse((pointer_x-4*self.scale,pointer_y-4*self.scale,pointer_x+4*self.scale,pointer_y+4*self.scale),fill=self.colors['accent'])
        canvas.alpha_composite(bar)
        if self.effect=='search-answer':
            for i,item in enumerate(self.spec['results']):
                progress=ease((t-(.58+i*.1))/.12)
                if not progress:continue
                row=Image.new('RGBA',(w,max(1,round(self.row_h))));rd=ImageDraw.Draw(row)
                rd.rounded_rectangle((p/3,0,w-p/3,self.row_h-p*.25),radius=p*.35,fill=colors['surface'])
                self.blocks[f'title{i}'].paint(row,p,p*.12,colors['foreground'])
                if 'detail' in item:self.blocks[f'detail{i}'].paint(row,p,self.row_h*.46,colors['muted'])
                row.putalpha(row.getchannel('A').point(lambda a:round(a*progress)))
                canvas.alpha_composite(row,(0,round(self.row_y+i*self.row_h+(1-progress)*p/2)))

    def comments(self,canvas,t):
        p=self.pad;d=ImageDraw.Draw(canvas)
        d.rounded_rectangle((p/3,p/3,self.w-p/3,self.h-p/3),radius=p,fill=self.colors['surface'],outline=self.colors['muted'],width=max(1,round(2*self.scale)))
        for i,item in enumerate(self.spec['comments']):
            progress=1 if i==0 else ease((t-(.16+i*.15))/.16)
            if not progress:continue
            row=Image.new('RGBA',(self.w,max(1,round(self.row_h))))
            self.blocks[f'author{i}'].paint(row,p,0,self.colors['muted'])
            self.blocks[f'comment{i}'].paint(row,p,self.row_h*.28,self.colors['foreground'])
            draw=ImageDraw.Draw(row)
            hx=self.w-p*1.2;hy=self.row_h*.08;size=8*self.scale
            heart=[]
            for step in range(65):
                angle=step/64*math.tau
                heart.append((hx+size*math.sin(angle)**3,hy-size*(13*math.cos(angle)-5*math.cos(2*angle)-2*math.cos(3*angle)-math.cos(4*angle))/16))
            draw.line(heart,fill=self.colors['muted'],width=max(1,round(2*self.scale)))
            if 'likes' in item:
                font=ImageFont.truetype(self.font,max(7,round(17*self.scale)))
                text=str(item['likes']);draw=ImageDraw.Draw(row)
                draw.text((self.w-p-draw.textlength(text,font=font),self.row_h*.2),text,fill=self.colors['muted'],font=font,anchor='lt')
            row.putalpha(row.getchannel('A').point(lambda a:round(a*progress)))
            canvas.alpha_composite(row,(0,round(p+i*self.row_h+(1-progress)*p*.4)))

    def neon(self,canvas,t):
        w=self.w;h=self.h;progress=ease((t-.23)/.3)
        points=[(w*.18,h*.58),(w*.4,h*.77),(w*.82,h*.25)]
        stroke=Image.new('RGBA',canvas.size);d=ImageDraw.Draw(stroke)
        lengths=[math.dist(points[i],points[i+1]) for i in range(2)];remaining=progress*sum(lengths)
        for i,length in enumerate(lengths):
            fraction=min(1,max(0,remaining/length));a=points[i];b=points[i+1]
            if fraction:d.line((a,(a[0]+(b[0]-a[0])*fraction,a[1]+(b[1]-a[1])*fraction)),fill=self.colors['accent'],width=max(2,round(19*self.scale)))
            remaining-=length
        canvas.alpha_composite(stroke.filter(ImageFilter.GaussianBlur(max(1,12*self.scale))))
        canvas.alpha_composite(stroke)
        block=self.blocks['text'];block.paint(canvas,self.pad,(h-block.height)/2,self.colors['foreground'],align='center')

    def entrance(self,canvas,t):
        block=self.blocks['text'];base_y=(self.h-block.height)/2
        draw=ImageDraw.Draw(canvas);total=sum(len(line.split()) for line in block.lines);index=0
        for row,line in enumerate(block.lines):
            x=self.pad+(block.width-draw.textlength(line,font=block.font))/2
            for word in line.split():
                width=math.ceil(draw.textlength(word,font=block.font))+2
                progress=ease((t-(.1+index/max(1,total)*.32))/.22)
                tile=Image.new('RGBA',(width,block.line_height))
                ImageDraw.Draw(tile).text((0,(1-progress)*block.line_height*.7),word,font=block.font,fill=self.colors['foreground'],anchor='lt')
                if progress<1:tile=tile.filter(ImageFilter.GaussianBlur((1-progress)*2*self.scale))
                tile.putalpha(tile.getchannel('A').point(lambda a:round(a*progress)))
                canvas.alpha_composite(tile,(round(x),round(base_y+row*block.line_height)))
                x+=draw.textlength(word+' ',font=block.font);index+=1

    def frame(self,index):
        if isinstance(index,bool) or not isinstance(index,int) or not 0<=index<self.spec['frames']:
            raise ValueError(f'frame must be an integer from 0 to {self.spec["frames"]-1}')
        image=Image.new('RGB',(self.spec['width'],self.spec['height']),self.colors['background'])
        canvas=Image.new('RGBA',(self.w,self.h))
        t=index/(self.spec['frames']-1)
        if self.effect.startswith('search-'):self.search(canvas,t,index)
        elif self.effect=='social-comments':self.comments(canvas,t)
        elif self.effect=='neon-check':self.neon(canvas,t)
        else:self.entrance(canvas,t)
        image.paste(canvas,(self.slot['x'],self.slot['y']),canvas)
        return image
