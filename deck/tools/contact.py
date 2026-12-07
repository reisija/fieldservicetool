"""Contact sheets from rendered PNGs: contact.py <png_dir> [cols] [per_sheet]. Writes sheet-NN.png into <png_dir>/.."""
import glob, os, sys
from PIL import Image, ImageDraw
d = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 4; per = int(sys.argv[3]) if len(sys.argv) > 3 else 16
fs = sorted(glob.glob(os.path.join(d, 's-*.png')))
out = os.path.join(d, '..')
for g in range(0, len(fs), per):
    ims = [Image.open(f) for f in fs[g:g + per]]
    w, h = ims[0].size; tw, th = w // 2, h // 2; pad = 8
    rows = (len(ims) + cols - 1) // cols
    S = Image.new('RGB', (cols * (tw + pad) + pad, rows * (th + pad + 14) + pad), (60, 60, 60))
    dr = ImageDraw.Draw(S)
    for i, im in enumerate(ims):
        x = pad + (i % cols) * (tw + pad); y = pad + (i // cols) * (th + pad + 14)
        S.paste(im.resize((tw, th)), (x, y + 14)); dr.text((x, y), os.path.basename(fs[g + i]), fill='white')
    S.save(os.path.join(out, f'sheet-{g // per + 1:02d}.png'))
print('sheets in', os.path.abspath(out))
