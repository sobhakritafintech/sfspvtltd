from PIL import Image, ImageDraw, ImageFont
W,H=1280,720
im=Image.new('RGB',(W,H),'white'); d=ImageDraw.Draw(im)
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def F(sz,b=False): return ImageFont.truetype(bold if b else font,sz)
# Heading
x=100
d.rounded_rectangle((x,56,x+115,62),radius=3,fill='#9b62e7')
d.text((x,82),'TEAM',font=F(52,True),fill='#5b5b5b')
d.text((x+170,82),'HIERARCHY 1',font=F(52,True),fill='#9860df')
# Manager card: reference-sized capsule, compact 104px profile circle.
mx,my=560,201
d.rounded_rectangle((mx+52,my,mx+390,my+108),radius=54,fill='#9860df')
d.ellipse((mx-5,my-7,mx+109,my+107),fill='#9860df')
d.ellipse((mx,my-2,mx+104,my+102),fill='#d9d9d9')
d.text((mx+52,my+32),'SP',font=F(25,True),fill='#555555',anchor='mm')
d.text((mx+132,my+35),'Shalini P',font=F(21,True),fill='white')
d.text((mx+132,my+65),'Managing Director',font=F(16),fill='#ffffff')
# Reporting connectors: soft grey, centered on the manager profile.
center=612; branch_y=376
# manager bottom to branch
d.line((center,my+107,center,branch_y),fill='#eeeeee',width=3)
d.line((277,branch_y,993,branch_y),fill='#eeeeee',width=3)
# Direct reports
people=[(126,'Bhavani Kumar','Operations Manager','BK','#d3dc31'),(484,'Chitra Menon','Finance Manager','CM','#71cbbb'),(842,'Arjun Rao','Sales Manager','AR','#31bea0')]
for x,name,role,initial,color in people:
    cx=x+151
    d.line((cx,branch_y,cx,456),fill='#eeeeee',width=3)
    # card body is a transparent 302x229 canvas with a colored lower capsule
    d.rounded_rectangle((x,550,x+302,659),radius=55,fill=color)
    d.ellipse((cx-57,449,cx+57,563),fill=color)
    d.ellipse((cx-52,454,cx+52,558),fill='#d9d9d9')
    d.text((cx,506),initial,font=F(24,True),fill='#555555',anchor='mm')
    d.text((cx,595),name,font=F(20,True),fill='white',anchor='mm')
    d.text((cx,626),role,font=F(16),fill='white',anchor='mm')
# subtle footer caption
# keep the canvas clean and reference-like
out='/mnt/data/work/sfspvtltd/review-output/orgchart-preview.png'
im.save(out)
