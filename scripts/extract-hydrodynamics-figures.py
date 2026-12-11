"""Extract the published plots, including their original scales and labels."""
from pathlib import Path
import sys
import pymupdf
from PIL import Image

paper = pymupdf.open(sys.argv[1])
out = Path(__file__).resolve().parents[1] / 'public' / 'paper' / '2608.29229v1'
out.mkdir(parents=True, exist_ok=True)
def export(page, rect, name):
    pix = paper[page-1].get_pixmap(matrix=pymupdf.Matrix(2.5, 2.5), clip=rect, alpha=False)
    Image.frombytes('RGB', (pix.width, pix.height), pix.samples).save(out / (name+'.webp'), lossless=True)
for page, rect, name in [(38,(110,309,501,431),'fig2'),(39,(110,125,501,434),'fig3'),
                          (40,(129,409,482,580),'fig4'),(42,(123,175,484,547),'fig5'),
                          (45,(111,118,493,266),'fig6'),(46,(145,115,453,432),'fig7'),
                          (47,(145,288,453,605),'fig8')]:
    export(page,rect,name)
for i in range(5):
    export(39,(111,162+i*53.5,500,216+i*53.5),'fig3-row'+str(i+1))
for i,(x1,x2) in enumerate([(145,269),(270,377),(378,482)]):
    export(42,(x1,215,x2,543),'fig5-col'+str(i+1))
