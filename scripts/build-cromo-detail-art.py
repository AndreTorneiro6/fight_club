"""Derives the detailed cromo art from the club's templates (local only).

Keeps frames and panels; erases the sample player and sample values.
Needs opencv-python-headless. Run from the repository root.
"""
import cv2
import numpy as np

SOURCE = "templates/caderneta/Pasted image{}.png"
OUT = "public/cromos/detail/{}.webp"
# Rectangles in template pixels (both faces side by side, 1536x1024).
FRONT = [
    (60, 150, 228, 352), (70, 353, 228, 396),  # rating, initials, caption
    (527, 196, 700, 356),  # division history
    *[(256, y, 314, y + 36) for y in (590, 637, 686, 735, 782, 832)],
    *[(122, y, 252, y + 30) for y in (593, 640, 688, 737, 785, 835)],  # labels
    (398, 615, 700, 650), (395, 708, 700, 767),  # statistics
    (334, 808, 522, 852),  # recent results
]
BACK = [
    (1080, 101, 1228, 135),  # back title
    (1312, 762, 1442, 789),  # reputation word
    (1291, 800, 1496, 916),  # player type
]


# Large areas are covered by live content, so fade to the panel black instead.
FRONT_DARK = [
    (58, 152, 228, 394),
    (256, 136, 506, 410),
    (334, 806, 522, 856),
    (531, 199, 697, 352),
    (140, 414, 628, 508),
]
BACK_DARK = [(808, 140, 1500, 362), (848, 384, 1492, 624), (850, 682, 1276, 913), (1296, 803, 1488, 913)]


def darken(image, rects):
    mask = np.zeros(image.shape[:2], np.float32)
    for x1, y1, x2, y2 in rects:
        mask[y1:y2, x1:x2] = 1
    mask = cv2.GaussianBlur(mask, (0, 0), 5)[..., None]
    return (image * (1 - mask) + np.array((9, 8, 8)) * mask).astype(np.uint8)


TINT = {"prata": (235, 228, 222), "bronze": (130, 172, 232)}  # BGR
ICONS = [(66, y, 122, y + 40) for y in (588, 635, 683, 732, 780, 830)]


def retint_icons(art, tint):
    gold = cv2.imread(SOURCE.format(" (5)"))
    for x1, y1, x2, y2 in ICONS:
        light = cv2.cvtColor(gold[y1:y2, x1:x2], cv2.COLOR_BGR2GRAY) / 255.0
        alpha = np.clip(light * 1.4, 0, 1)[..., None]
        art[y1:y2, x1:x2] = (np.array((9, 8, 8)) * (1 - alpha) + np.array(tint) * alpha)


def clean(image, rects):
    mask = np.zeros(image.shape[:2], np.uint8)
    for x1, y1, x2, y2 in rects:
        mask[y1:y2, x1:x2] = 255
    return cv2.inpaint(image, mask, 6, cv2.INPAINT_TELEA)


def save(name, image, quality=88):
    assert cv2.imwrite(OUT.format(name), image, [cv2.IMWRITE_WEBP_QUALITY, quality])


for theme, suffix in (("ouro", " (5)"), ("prata", " (8)"), ("bronze", " (10)")):
    art = cv2.imread(SOURCE.format(suffix))
    assert art.shape[:2] == (1024, 1536), suffix
    art = darken(clean(art, FRONT + BACK), FRONT_DARK + BACK_DARK)
    if theme != "ouro":
        retint_icons(art, TINT[theme])
    save(f"{theme}-front", art[:, 0:766])
    save(f"{theme}-back", art[:, 770:1536])

# Badges exactly as drawn on the gold back; cropped before any cleaning.
gold = cv2.imread(SOURCE.format(" (5)"))
for row, names in enumerate(
    (
        ("bar", "champion", "scavenger", "fairplay"),
        ("social", "organizer", "trade", "vale-tudo"),
    )
):
    for name, x in zip(names, (866, 1016, 1166, 1315)):
        y = 383 + row * 127
        badge = gold[y : y + 120, x : x + 138].copy()
        # The sample player's tick is drawn on some badges: mirror the clean
        # left side over it, around the hexagon's own axis (crops are not
        # centred). The app draws its own tick on earned badges.
        if name not in ("scavenger", "organizer"):
            light = cv2.cvtColor(badge, cv2.COLOR_BGR2GRAY)[45:75].sum(axis=0)
            axis = (light[:30].argmax() + 95 + light[95:132].argmax()) / 2
            for x in range(int(axis) + 22, badge.shape[1]):
                source = max(0, round(2 * axis - x))
                badge[0:38, x] = badge[0:38, source]
        save(f"badge-{name}", badge)
