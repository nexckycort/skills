#!/usr/bin/env python3
"""Portada con una persona que sale del teléfono. Necesita opencv-python-headless, numpy y, para `cutout`, rembg[cpu].
  cover.py cutout foto.jpg persona.png
  cover.py compose capas/ persona.png salida.png '{"photo":[x,y,ancho],"clip":y,"ui":[390,866]}'
capas/ contiene fondo.png (fondo y título) y lo que guarda render-device.mjs con COVER=1. Las medidas están en puntos de la interfaz.
"""
import json
import sys

import cv2
import numpy as np


def cutout(source, target):
    from rembg import new_session, remove

    image = cv2.imread(source)
    mask = remove(image, session=new_session("birefnet-general-lite"), only_mask=True).astype(np.float32) / 255
    color = image.astype(np.float32)
    # Extiende el color interior hacia el borde para que no quede un halo del fondo original.
    solid = (mask > 0.97).astype(np.float32)
    weight = cv2.GaussianBlur(solid, (0, 0), 5)[..., None]
    inner = cv2.GaussianBlur(color * solid[..., None], (0, 0), 5) / np.maximum(weight, 1e-3)
    edge = np.clip((0.99 - mask) / 0.35, 0, 1)[..., None] * (weight > 0.02)
    color = color * (1 - edge) + inner * edge
    alpha = np.clip((mask - 0.12) / 0.8, 0, 1) * 255
    cv2.imwrite(target, np.dstack([color.clip(0, 255), alpha]).astype(np.uint8))


def read(path):
    return cv2.imread(path, cv2.IMREAD_UNCHANGED).astype(np.float32) / 255


def layer(folder, name):
    """La diferencia entre la capa sobre negro y sobre blanco es su transparencia. El color queda premultiplicado."""
    black, white = (read(f"{folder}/{name}-{i}.png")[..., :3] for i in (0, 1))
    return black, np.clip(1 - (white - black).mean(2), 0, 1)[..., None]


def place(base, color, alpha, dx, dy, blur, strength):
    height, width = base.shape[:2]
    shadow = cv2.warpAffine(alpha[..., 0], np.float32([[1, 0, dx], [0, 1, dy]]), (width, height))
    shadow = cv2.GaussianBlur(shadow, (0, 0), blur)[..., None] * strength
    base = base * (1 - shadow) + np.float32([0.05, 0.10, 0.20]) * base * shadow
    return color + base * (1 - alpha)


def compose(folder, person, target, options):
    o = json.loads(options)
    base = read(f"{folder}/fondo.png")[..., :3]
    height, width = base.shape[:2]
    base = place(base, *layer(folder, "back"), 30, 50, 45, 0.42)
    x, y, w = o["photo"]
    uw, uh = o.get("ui", [390, 866])
    cut = read(person)
    scale = w / cut.shape[1]
    cut[max(0, int((o["clip"] - y) / scale)):] = 0
    cut[..., :3] *= cut[..., 3:]
    corners = np.float32(json.load(open(f"{folder}/corners.json")))
    matrix = cv2.getPerspectiveTransform(np.float32([[0, 0], [uw, 0], [uw, uh], [0, uh]]), corners)
    matrix = matrix @ np.array([[scale, 0, x], [0, scale, y], [0, 0, 1]])
    cut = cv2.warpPerspective(cut, matrix, (width, height), flags=cv2.INTER_AREA)
    base = place(base, cut[..., :3], cut[..., 3:], 10, 26, 22, 0.5)
    try:
        front = layer(folder, "front")
    except AttributeError:
        front = None
    if front:
        base = place(base, *front, 0, 30, 26, 0.5)
    cv2.imwrite(target, (base.clip(0, 1) * 255).round().astype(np.uint8))


if __name__ == "__main__":
    commands = {"cutout": (cutout, 2), "compose": (compose, 4)}
    name, *args = sys.argv[1:] or [""]
    if name not in commands or len(args) != commands[name][1]:
        sys.exit(__doc__)
    commands[name][0](*args)
