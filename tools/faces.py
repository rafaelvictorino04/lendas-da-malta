# Recorta a cabeça de cada imagem em champions/ (GrabCut) e gera os recursos do jogo em assets/<id>/
import cv2, numpy as np, os, sys
from PIL import Image
K = 1.085  # coordenadas medidas na imagem reduzida -> originais
BOXES = {
 'ivan':  (665, 290, 1010, 690), 'pedro': (760, 212, 1070, 610), 'grifo': (715, 175, 1040, 605), 'pinho': (915, 268, 1185, 715),
 'pepe':  (1010, 340, 1290, 712), 'rueda': (745, 462, 990, 800), 'fufa':  (785, 278, 1030, 630), 'gabi':  (462, 625, 800, 1050),
 'rafaelv': (712, 343, 994, 680), 'jorge': (705, 80, 960, 410),
}
SRC = {'rafaelv': 'champions/rafa.jpeg', 'jorge': 'champions/jorge.JPG'}
def cut(n, b):
    path = SRC.get(n, f'champions/{n}.jpeg')
    im = cv2.imread(path)
    x0, y0, x1, y1 = [int(v * K) for v in b]
    pad = int((x1 - x0) * 0.12)
    X0, Y0, X1, Y1 = max(0, x0 - pad), max(0, y0 - pad), min(im.shape[1], x1 + pad), min(im.shape[0], y1 + pad)
    crop = im[Y0:Y1, X0:X1].copy()
    h, w = crop.shape[:2]
    yy, xx = np.ogrid[:h, :w]
    cx, cy = w / 2, h / 2
    ell = ((xx - cx) / (w * 0.46)) ** 2 + ((yy - cy) / (h * 0.48)) ** 2
    mask = np.full((h, w), cv2.GC_BGD, np.uint8)
    mask[ell < 1.0] = cv2.GC_PR_BGD
    mask[ell < 0.72] = cv2.GC_PR_FGD
    core = ((xx - cx) / (w * 0.22)) ** 2 + ((yy - cy * 1.08) / (h * 0.26)) ** 2
    mask[core < 1] = cv2.GC_FGD
    bgd = np.zeros((1, 65), np.float64); fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(crop, mask, None, bgd, fgd, 6, cv2.GC_INIT_WITH_MASK)
    m = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    nlab, lab, stats, _ = cv2.connectedComponentsWithStats(m)
    if nlab > 1:
        big = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA]); m = np.where(lab == big, 255, 0).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    m = cv2.GaussianBlur(m, (0, 0), 2.2)
    lim = np.clip((1.0 - ell) * 8, 0, 1)
    # zona de segurança: o oval interior (cara + cabelo) entra sempre
    safe = ((xx - cx) / (w * 0.37)) ** 2 + ((yy - cy * 0.98) / (h * 0.42)) ** 2
    safe = np.clip((1.0 - safe) * 6, 0, 1) * 255
    m = np.maximum(m.astype(np.float32), safe)
    m = (m * lim).astype(np.uint8)
    rgba = cv2.cvtColor(crop, cv2.COLOR_BGR2RGBA); rgba[:, :, 3] = m
    out = Image.fromarray(rgba)
    out = out.crop(out.getbbox())
    return out.resize((150, int(150 * out.height / out.width)), Image.LANCZOS), Image.open(path).convert('RGB'), (x0, y0, x1, y1)
if __name__ == '__main__':
    only = sys.argv[1:]
    tiles = []
    for n, b in BOXES.items():
        if only and n not in only: continue
        face, full, box = cut(n, b)
        os.makedirs(f'assets/{n}', exist_ok=True)
        face.save(f'assets/{n}/face.png', optimize=True)
        cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
        s = max(box[2] - box[0], box[3] - box[1]) * 1.9
        x0 = max(0, min(full.width - s, cx - s / 2)); y0 = max(0, min(full.height - s, cy - s * 0.42))
        full.crop((int(x0), int(y0), int(x0 + s), int(y0 + s))).resize((320, 320), Image.LANCZOS).save(f'assets/{n}/portrait.jpg', quality=86, optimize=True)
        full.resize((600, 804), Image.LANCZOS).save(f'assets/{n}/splash.jpg', quality=82, optimize=True)
        t = Image.new('RGB', (160, 200), (50, 110, 50)); t.paste(face, (5, 5), face); tiles.append(t)
    sheet = Image.new('RGB', (160 * len(tiles), 200)); [sheet.paste(t, (i * 160, 0)) for i, t in enumerate(tiles)]
    sheet.save('/tmp/claude-shots/gc_sheet.png'); print('ok', len(tiles))
