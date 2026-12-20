#!/usr/bin/env python3
"""Génère les icônes PNG de Calcul mental (Python 3 seul, sans bibliothèque externe).

Utilisation, depuis le dossier du projet :  python3 tools/icones.py

Dessin : 4 tuiles colorées avec les signes + − × ÷ sur fond crème.
Les PNG sont opaques (iOS remplit la transparence en noir).
"""
import math
import os
import struct
import zlib

FOND = (255, 250, 240)
# (couleur de la tuile, couleur du signe, signe)
TUILES = [
    ((242, 183, 5), (43, 27, 0), "+"),       # or (Bidou)
    ((31, 95, 209), (255, 255, 255), "-"),   # bleu (Loupinette)
    ((27, 127, 58), (255, 255, 255), "x"),   # vert
    ((210, 69, 60), (255, 255, 255), "/"),   # rouge
]
CENTRES = [(0.29, 0.29), (0.71, 0.29), (0.29, 0.71), (0.71, 0.71)]
DEMI_TUILE = 0.19
RAYON_TUILE = 0.07
BARRE = 0.105      # demi-longueur des barres
EPAISSEUR = 0.034  # demi-épaisseur des barres
POINT = 0.036      # rayon des points du ÷
ECART_POINT = 0.09


def dans_rect_arrondi(x, y, cx, cy, h, r):
    dx = max(abs(x - cx) - (h - r), 0.0)
    dy = max(abs(y - cy) - (h - r), 0.0)
    return dx * dx + dy * dy <= r * r


def dist_segment(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    t = ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)
    t = max(0.0, min(1.0, t))
    qx, qy = ax + t * vx - px, ay + t * vy - py
    return math.hypot(qx, qy)


def dans_signe(x, y, cx, cy, signe):
    if signe in "+-/":
        if dist_segment(x, y, cx - BARRE, cy, cx + BARRE, cy) <= EPAISSEUR:
            return True
    if signe == "+":
        return dist_segment(x, y, cx, cy - BARRE, cx, cy + BARRE) <= EPAISSEUR
    if signe == "x":
        d = BARRE * 0.85
        return (dist_segment(x, y, cx - d, cy - d, cx + d, cy + d) <= EPAISSEUR
                or dist_segment(x, y, cx - d, cy + d, cx + d, cy - d) <= EPAISSEUR)
    if signe == "/":
        return (math.hypot(x - cx, y - cy + ECART_POINT) <= POINT
                or math.hypot(x - cx, y - cy - ECART_POINT) <= POINT)
    return False


def couleur_point(x, y):
    for (fond_tuile, encre, signe), (cx, cy) in zip(TUILES, CENTRES):
        if abs(x - cx) <= DEMI_TUILE and abs(y - cy) <= DEMI_TUILE:
            if not dans_rect_arrondi(x, y, cx, cy, DEMI_TUILE, RAYON_TUILE):
                return FOND
            return encre if dans_signe(x, y, cx, cy, signe) else fond_tuile
    return FOND


def dessiner(taille, echelle, sur_echantillon=3):
    """echelle < 1 : dessin réduit au centre (icône « maskable »)."""
    lignes = []
    n = sur_echantillon
    for j in range(taille):
        ligne = bytearray([0])  # filtre PNG « aucun »
        for i in range(taille):
            r = g = b = 0
            for sj in range(n):
                for si in range(n):
                    u = (i + (si + 0.5) / n) / taille
                    v = (j + (sj + 0.5) / n) / taille
                    x = 0.5 + (u - 0.5) / echelle
                    y = 0.5 + (v - 0.5) / echelle
                    c = couleur_point(x, y)
                    r += c[0]; g += c[1]; b += c[2]
            k = n * n
            ligne += bytes((round(r / k), round(g / k), round(b / k)))
        lignes.append(bytes(ligne))
    return b"".join(lignes)


def ecrire_png(chemin, taille, pixels):
    def bloc(type_, donnees):
        return (struct.pack(">I", len(donnees)) + type_ + donnees
                + struct.pack(">I", zlib.crc32(type_ + donnees) & 0xFFFFFFFF))
    entete = struct.pack(">IIBBBBB", taille, taille, 8, 2, 0, 0, 0)  # RVB 8 bits
    with open(chemin, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(bloc(b"IHDR", entete))
        f.write(bloc(b"IDAT", zlib.compress(pixels, 9)))
        f.write(bloc(b"IEND", b""))


def main():
    dossier = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icons")
    os.makedirs(dossier, exist_ok=True)
    # La zone sûre d'une icône « maskable » est le disque central de rayon 40 % :
    # à l'échelle 0,7, les coins des tuiles restent dedans.
    for nom, taille, echelle in [
        ("icon-512.png", 512, 1.0),
        ("icon-192.png", 192, 1.0),
        ("apple-touch-icon.png", 180, 1.0),
        ("favicon-32.png", 32, 1.0),
        ("icon-maskable-512.png", 512, 0.7),
    ]:
        ecrire_png(os.path.join(dossier, nom), taille, dessiner(taille, echelle))
        print("écrit : icons/" + nom)


if __name__ == "__main__":
    main()
