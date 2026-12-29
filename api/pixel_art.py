"""Turns a visitor ticket into a small pixel drawing of the Karnataka coast.

Standard library only. The same ticket always gives the same reply, byte for byte:
every choice comes from a SHA-256 counter stream over the ticket id, and all of the
geometry is integer arithmetic.

Local use: python api/pixel_art.py  (listens on 127.0.0.1:5317)
"""

import hashlib
import json
import os
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

COLS = 64
ROWS = 40
MAX_BYTES = 64 * 1024
LOCAL_ADDRESS = ("127.0.0.1", 5317)

ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
ID_PATTERN = re.compile(r"SM-([0-9A-HJKMNP-TV-Z]{4})-([0-9A-HJKMNP-TV-Z]{4})-([0-9A-HJKMNP-TV-Z]{3})([0-9A-HJKMNP-TV-Z])")
OPEN_TAG = '<metadata id="sm-ticket">'
CLOSE_TAG = "</metadata>"

# Palette slots. Every scene uses the same twelve, recoloured by time of day.
SKY_TOP, SKY_MID, SKY_LOW, LIGHT, FAR, NEAR, SEA, GLINT, SAND, WOOD, LEAF, WHITE = range(12)

PALETTES = {
    "Dawn": ["#4a4693", "#b96a9c", "#ffb08c", "#fff1b5", "#8d78bd", "#35707a",
             "#355f9f", "#93d5e3", "#eeba7e", "#6b3f52", "#36c488", "#fff8ee"],
    "Noon": ["#2f7ee0", "#57a5f2", "#a9dcff", "#fff17a", "#62b3b8", "#1d7a5d",
             "#1565b5", "#58d8ea", "#ffd98c", "#8b5630", "#4be072", "#ffffff"],
    "Dusk": ["#352d78", "#93438c", "#ff8750", "#ffd445", "#a9507f", "#4b3672",
             "#2b4886", "#f0857c", "#dd9c63", "#35203f", "#23ab8a", "#ffeadb"],
    "Night": ["#141b40", "#1e2c62", "#2e4a8c", "#f6f2c6", "#40589c", "#24666e",
              "#17396f", "#55bddc", "#9a93b4", "#70587c", "#35c795", "#e9f1ff"],
}
# Under the monsoon the sky turns slate, and the top sky colour is used for the cloud bank.
MONSOON_SKIES = {
    "Dawn": ["#4d5578", "#8a84a6", "#d3a9a8"],
    "Noon": ["#4f6788", "#7f99b5", "#b7cbd8"],
    "Dusk": ["#453f66", "#7a6188", "#c98579"],
    "Night": ["#10162e", "#222d50", "#384872"],
}

NUMBERS = ["No", "One", "Two", "Three", "Four", "Five"]
RAMP = " .`-:;=+*oxOX#%@"


class TicketError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


class Stream:
    """An endless, repeatable run of bytes for one ticket."""

    def __init__(self, ticket_id):
        self.seed = ("pixel:v1:" + ticket_id).encode("ascii")
        self.block = 0
        self.pool = bytearray()

    def below(self, bound):
        while len(self.pool) < 4:
            self.pool += hashlib.sha256(self.seed + b":" + str(self.block).encode("ascii")).digest()
            self.block += 1
        value = int.from_bytes(self.pool[:4], "big")
        del self.pool[:4]
        return value % bound

    def between(self, low, high):
        return low + self.below(high - low + 1)

    def pick(self, options):
        return options[self.below(len(options))]

    def chance(self, percent):
        return self.below(100) < percent


def check_character(body):
    return ALPHABET[hashlib.sha256(("check:v1:" + body).encode("ascii")).digest()[0] % 32]


def payload_of(ticket_id):
    """The eleven characters of a well formed id, or None."""
    match = ID_PATTERN.fullmatch(ticket_id) if isinstance(ticket_id, str) else None
    if not match:
        return None
    body = match[1] + match[2] + match[3]
    return body if check_character(body) == match[4] else None


def read_ticket(text):
    """Finds the metadata block by plain string search. The XML is never parsed."""
    start = text.find(OPEN_TAG)
    if start < 0 or text.find(OPEN_TAG, start + 1) >= 0:
        raise TicketError("That file is not a ticket from this site. Choose the .svg file you downloaded.")
    start += len(OPEN_TAG)
    end = text.find(CLOSE_TAG, start)
    damaged = TicketError("That ticket file looks damaged. Download your ticket again and use the new file.")
    if end < 0 or end - start > 512:
        raise damaged
    try:
        data = json.loads(text[start:end])
    except (ValueError, RecursionError):
        raise damaged from None
    if not isinstance(data, dict) or data.get("v") != 1 or payload_of(data.get("id")) is None:
        raise TicketError("The ticket number in that file is not valid. Download your ticket again and use it unchanged.")
    return data["id"]


class Canvas:
    def __init__(self):
        self.cells = [[SKY_TOP] * COLS for _ in range(ROWS)]

    def put(self, x, y, colour):
        if 0 <= x < COLS and 0 <= y < ROWS:
            self.cells[y][x] = colour

    def run(self, x, y, length, colour):
        for step in range(length):
            self.put(x + step, y, colour)


def paint_sky(canvas, horizon, monsoon):
    first = horizon * 9 // 22
    second = horizon * 16 // 22
    for y in range(horizon):
        for x in range(COLS):
            colour = SKY_TOP if y < first else SKY_MID if y < second else SKY_LOW
            # A thinning scatter above each boundary softens the step between bands.
            for edge in (first, second):
                if (y == edge - 1 and (x + y) % 2 == 0) or (y == edge - 2 and (x + y) % 4 == 0):
                    colour += 1
            # The monsoon sky is pale, so that the dark cloud bank stands out against it.
            canvas.cells[y][x] = max(colour, SKY_MID) if monsoon else colour


def paint_stars(canvas, stream, horizon):
    # One star in each patch of a loose grid, so they spread out instead of clumping.
    for column in range(8):
        for row in range(2):
            if stream.chance(70):
                x = column * 8 + stream.below(7)
                y = row * (horizon // 3) + stream.below(horizon // 3)
                canvas.put(x, y, WHITE if stream.chance(60) else GLINT)
    for _ in range(stream.between(1, 3)):
        x, y = stream.between(3, 60), stream.between(2, horizon // 2)
        for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            canvas.put(x + dx, y + dy, WHITE if (dx, dy) == (0, 0) else GLINT)


MOONS = ["Crescent", "Half", "Gibbous", "Full"]


def paint_disc(canvas, cx, cy, radius, colour, shadow_offset=None):
    """A sun, or a moon whose unlit part is left as sky."""
    edge = radius * radius + radius
    for dy in range(-radius, radius + 1):
        for dx in range(-radius, radius + 1):
            if dx * dx + dy * dy > edge:
                continue
            if shadow_offset is not None and (dx - shadow_offset) ** 2 + dy * dy <= edge:
                continue
            canvas.put(cx + dx, cy + dy, colour)


def cloud(canvas, x, y, width, colour):
    """Flat base, two rounded humps."""
    canvas.run(x, y, width, colour)
    canvas.run(x + 2, y - 1, width - 4, colour)
    canvas.run(x + width // 4, y - 2, width // 3, colour)
    canvas.run(x + width // 4 + 1, y - 3, width // 3 - 2, colour)
    canvas.run(x + width * 5 // 8, y - 2, width // 5, colour)
    canvas.run(x + 3, y + 1, width - 8, colour)


def paint_cloud_bank(canvas, stream):
    for x in range(COLS):
        for y in range(3):
            canvas.put(x, y, SKY_TOP)
    x = stream.between(-2, 3)
    while x < COLS + 4:
        radius = stream.between(4, 7)
        paint_disc(canvas, x, stream.between(1, 3), radius, SKY_TOP)
        x += radius + stream.between(1, 4)


def ridge_heights(stream, reach, peak_low, peak_high):
    """Summits stepping down from the land edge towards open sea, with broken crest lines."""
    peaks = [(stream.between(-2, 8), stream.between(peak_high - 2, peak_high), stream.between(17, 23))]
    for index in range(3):
        centre = stream.between(8 + index * reach // 4, 14 + index * reach // 4)
        height = stream.between(peak_low, max(peak_low, peak_high - 1 - index * 2))
        peaks.append((centre, height, stream.between(9, 15)))
    heights = []
    for x in range(COLS):
        best = 0
        for centre, height, spread in peaks:
            distance = abs(x - centre)
            # Flat for a cell or two at the summit, then an even slope to the foot.
            best = max(best, height * (spread - max(0, distance - 1)) // spread)
        if best > 2 and stream.chance(30):
            best += 1 if stream.chance(50) else -1
        heights.append(best)
    return heights


def paint_ridges(canvas, stream, horizon, land_left):
    far = ridge_heights(stream, 44, 7, 13)
    near = ridge_heights(stream, 24, 3, 7)
    for heights, colour in ((far, FAR), (near, NEAR)):
        for step, height in enumerate(heights):
            x = step if land_left else COLS - 1 - step
            for y in range(horizon - height, horizon):
                canvas.put(x, y, colour)
            # Tree tops along the nearer ridge.
            if colour == NEAR and height > 1 and step % 3 == 0:
                canvas.put(x, horizon - height - 1, colour)


def paint_sea(canvas, stream, horizon, shore, rough):
    for y in range(horizon, shore):
        canvas.run(0, y, COLS, SEA)
    y, gap = horizon + 1, 1
    while y < shore - 1:
        depth = y - horizon
        length = 2 + depth // 3
        period = length + (5 if rough else 8) + depth // 2
        x = stream.below(period) - period
        while x < COLS:
            canvas.run(x, y, length, GLINT)
            x += period
        y += gap + 1
        gap = 1 if rough or depth < 5 else 2


def paint_reflection(canvas, stream, cx, horizon, shore, colour):
    for y in range(horizon, shore - 1):
        depth = y - horizon
        half = max(1, 4 - depth // 3) + stream.below(2)
        shift = stream.between(-1, 1)
        if depth % 2 == 0:
            canvas.run(cx - half + shift, y, half * 2 + 1, colour)
        else:
            canvas.run(cx - half - 1 + shift, y, 2, colour)
            canvas.run(cx + half + shift, y, 2, colour)


def paint_boat(canvas, x, y, size, facing, night, sail):
    """y is the waterline. Size 1 is far out, 2 is close in."""
    if size == 1:
        canvas.run(x - 2, y - 1, 6, WOOD)
        canvas.run(x - 1, y, 4, WOOD)
        canvas.put(x - 3, y - 2, WOOD)
        for row in range(3):
            canvas.run(x if facing > 0 else x - row, y - 4 + row, row + 1, sail)
        canvas.run(x - 2, y + 1, 5, GLINT)
    else:
        canvas.run(x - 6, y - 2, 13, WOOD)
        canvas.run(x - 5, y - 1, 11, WHITE if not night else WOOD)
        canvas.run(x - 3, y, 7, WOOD)
        # The raised prow of a coastal fishing boat.
        canvas.put(x + 7 * facing, y - 3, WOOD)
        canvas.put(x - 7 * facing, y - 3, WOOD)
        for row in range(6):
            width = row * 2 // 3 + 1
            canvas.run(x + 1 if facing > 0 else x - width, y - 8 + row, width, sail)
        for row in range(7):
            canvas.put(x, y - 9 + row, WOOD)
        canvas.run(x - 5, y + 1, 4, GLINT)
        canvas.run(x + 2, y + 1, 4, GLINT)
    if night:
        lamp = x - (3 if size == 1 else 5) * facing
        canvas.put(lamp, y - (2 if size == 1 else 3), LIGHT)


def paint_lighthouse(canvas, x, base, height, night, outward):
    for dx in range(-4, 5):
        for dy in range(3 - abs(dx) // 2):
            canvas.put(x + dx, base + 1 - dy, NEAR)
    canvas.run(x - 3, base + 2, 7, WOOD)
    top = base - 1 - height
    for row in range(height):
        colour = WOOD if (row // 2) % 2 == 1 else WHITE
        canvas.run(x - 1, top + row, 3 if row < height * 2 // 3 else 4, colour)
    canvas.run(x - 2, top - 1, 5, WOOD)
    canvas.run(x - 1, top - 2, 3, LIGHT)
    canvas.run(x - 1, top - 3, 3, WOOD)
    canvas.put(x, top - 4, WOOD)
    if night:
        # Two widening rays of light.
        for step in range(3, 15, 2):
            canvas.put(x + step * outward, top - 2 - step // 4, LIGHT)
            canvas.put(x + step * outward, top - 2 + step // 4, LIGHT)


def line(x0, y0, x1, y1):
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx, sy = 1 if x0 < x1 else -1, 1 if y0 < y1 else -1
    error = dx + dy
    while True:
        yield x0, y0
        if x0 == x1 and y0 == y1:
            return
        doubled = 2 * error
        if doubled >= dy:
            error += dy
            x0 += sx
        if doubled <= dx:
            error += dx
            y0 += sy


# Frond shapes as points out from the top of the trunk, mirrored for the other side.
FRONDS = [
    ((2, -3), (5, -4), (8, -2)),
    ((3, -1), (6, 0), (8, 3)),
    ((2, 1), (4, 3), (4, 6)),
    ((1, -3), (2, -5), (4, -6)),
]


def paint_frond(canvas, x, y, points, side, scale):
    px, py = x, y
    for index, (dx, dy) in enumerate(points):
        nx, ny = x + side * dx * scale // 8, y + dy * scale // 8
        for cx, cy in line(px, py, nx, ny):
            canvas.put(cx, cy, LEAF)
            # Thicker near the trunk, with a ragged underside further out.
            if index == 0 or (index == 1 and (cx + cy) % 2 == 0):
                canvas.put(cx, cy + 1, LEAF)
        px, py = nx, ny


def paint_palm(canvas, stream, foot, height, lean):
    top_y = ROWS - 2 - height
    trunk = []
    for step in range(height + 1):
        x = foot + lean * step * step // (height * height)
        trunk.append((x, ROWS - 2 - step))
    crown_x = trunk[-1][0]
    scale = 5 + height // 7
    for side in (-1, 1):
        for index, frond in enumerate(FRONDS):
            if index < 3 or stream.chance(70):
                paint_frond(canvas, crown_x, top_y, frond, side, scale + stream.between(-1, 1))
    previous = foot
    for step, (x, y) in enumerate(trunk):
        canvas.put(x, y, WOOD)
        if x != previous:
            canvas.put(previous, y, WOOD)
        if step < height // 3:
            canvas.put(x + 1, y, WOOD)
        previous = x
    for dx, dy in ((-1, 1), (1, 1), (0, 2), (-1, 0)):
        canvas.put(crown_x + dx, top_y + dy, SAND)
    canvas.run(crown_x - 1, top_y - 1, 3, LEAF)


def paint_rocks(canvas, stream, x, colour, shine):
    """A large boulder with a smaller one leaning on it."""
    y = stream.between(36, 37)
    for left, top, widths in ((x, y - 1, (3, 5, 7, 7)), (x + 7, y + 1, (2, 4))):
        widest = max(widths)
        for level, width in enumerate(widths):
            canvas.run(left + (widest - width) // 2, top + level, width, colour)
        canvas.run(left + widest // 2 - 1, top, 2, shine)
        canvas.put(left + widest // 2 - 2, top + 1, shine)


def paint_shore_code(canvas, body, shore):
    """The line of surf spells the ticket id: 55 bits, foam or wet sand.

    Palm trunks cross the surf, so the bits take the cells they leave free.
    """
    number = 0
    for character in body:
        number = number * 32 + ALPHABET.index(character)
    free = [x for x in range(COLS) if canvas.cells[shore][x] not in (WOOD, LEAF, SAND)]
    spare = len(free) - 55
    for index, x in enumerate(free):
        bit = index - spare // 2
        if 0 <= bit < 55:
            canvas.cells[shore][x] = WHITE if number >> (54 - bit) & 1 else GLINT
        else:
            canvas.cells[shore][x] = SEA


def compose(ticket_id):
    body = payload_of(ticket_id)
    if body is None:
        raise TicketError("The ticket number in that file is not valid. Download your ticket again and use it unchanged.")
    stream = Stream(ticket_id)
    canvas = Canvas()

    time = stream.pick(["Dawn", "Noon", "Dusk", "Night"])
    night = time == "Night"
    roll = stream.below(100)
    weather = "Monsoon" if roll < 24 else "Cloudy" if roll < 56 else "Clear"
    monsoon = weather == "Monsoon"
    land_left = stream.chance(50)
    horizon = stream.between(21, 24)
    shore = 32

    paint_sky(canvas, horizon, monsoon)
    if night and not monsoon:
        paint_stars(canvas, stream, horizon)

    # Sun or moon sits over the open sea side.
    sun_x = stream.between(38, 55) if land_left else stream.between(8, 25)
    moon = None
    if night:
        moon = stream.pick(MOONS)
        sun_y, radius = stream.between(6, 10), 4
    elif time == "Noon":
        sun_x = stream.between(22, 42)
        sun_y, radius = stream.between(5, 8), stream.between(3, 4)
    else:
        radius = stream.between(5, 6)
        sun_y = horizon - stream.between(2, 6)
    if not monsoon:
        offset = None
        if moon and moon != "Full":
            offset = {"Crescent": 3, "Half": 1 + radius, "Gibbous": 2 * radius - 1}[moon]
            waxing = stream.chance(50)
            moon = ("Waxing " if waxing else "Waning ") + moon.lower() if moon != "Half" else (
                "First quarter" if waxing else "Last quarter")
            if waxing:
                offset = -offset
            if moon in ("First quarter", "Last quarter"):
                for dy in range(-radius, radius + 1):
                    for dx in range(0, radius + 1):
                        if dx * dx + dy * dy <= radius * radius + radius:
                            canvas.put(sun_x + (dx if waxing else -dx), sun_y + dy, LIGHT)
            else:
                paint_disc(canvas, sun_x, sun_y, radius, LIGHT, offset)
        else:
            moon = moon and "Full moon"
            paint_disc(canvas, sun_x, sun_y, radius, LIGHT)
            if time == "Noon":
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    for step in (radius + 2, radius + 3):
                        canvas.put(sun_x + dx * step, sun_y + dy * step, LIGHT)
    else:
        moon = moon and "Behind cloud"

    if weather == "Cloudy":
        colour = WHITE if time == "Noon" else FAR if night else SKY_LOW
        if time == "Dawn" or time == "Dusk":
            colour = FAR
        anchors = [stream.between(-4, 8), stream.between(20, 34), stream.between(46, 56)]
        skipped = stream.below(3)
        for index, x in enumerate(anchors):
            if index != skipped:
                cloud(canvas, x, stream.between(4, 11), stream.between(12, 17), colour)
    if monsoon:
        paint_cloud_bank(canvas, stream)

    paint_ridges(canvas, stream, horizon, land_left)
    paint_sea(canvas, stream, horizon, shore, monsoon)
    if not monsoon:
        paint_reflection(canvas, stream, sun_x, horizon, shore, LIGHT if time != "Noon" else WHITE)

    birds = 0 if night or monsoon else stream.pick([0, 2, 3, 3, 4, 5])
    if birds:
        # The flock keeps to the wider side of the sky, clear of the sun.
        span = (birds - 1) * 5
        if sun_x >= 32:
            x = stream.between(3, max(3, sun_x - radius - 6 - span))
        else:
            x = stream.between(min(sun_x + radius + 6, 60 - span), 60 - span)
        y = stream.between(4, 9)
        for index in range(birds):
            bx, by = x + index * 5, y + (index % 2) * 3 + stream.between(-1, 1)
            for dx, dy in ((-2, -1), (-1, 0), (0, 1), (1, 0), (2, -1)):
                canvas.put(bx + dx, by + dy, WHITE if time == "Noon" else WOOD)

    lighthouse = stream.chance(34)
    if lighthouse:
        step = stream.between(26, 31)
        x = step if land_left else COLS - 1 - step
        paint_lighthouse(canvas, x, horizon, stream.between(8, 11), night, 1 if land_left else -1)

    boats = stream.pick([0, 1, 1, 2, 2, 3])
    # Fixed berths keep boats from overlapping. Each is (distance from land edge, row below horizon, size).
    berths = [(46, 7, 2), (37, 3, 1), (56, 2, 1)]
    for index in range(boats):
        step, depth, size = berths[index]
        step += stream.between(-3, 3)
        x = step if land_left else COLS - 1 - step
        sail = stream.pick([WHITE, LIGHT, SKY_LOW]) if not night else FAR
        paint_boat(canvas, x, min(horizon + depth, shore - 2), size, stream.pick([-1, 1]), night, sail)

    if monsoon:
        phase = stream.below(9)
        for x0 in range(-8, COLS + 8, 3):
            y = (x0 * 5 + phase * 7) % 11 + 6
            while y < shore - 1:
                for step in range(3):
                    canvas.put(x0 - step // 1, y + step, GLINT if y + step < horizon else WHITE)
                y += 13

    # Beach, with a darker wet edge under the surf.
    for y in range(shore + 1, ROWS):
        canvas.run(0, y, COLS, SAND)
    for x in range(COLS):
        if (x // 3) % 2 == 0:
            canvas.put(x, shore + 1, WHITE if monsoon else FAR)
    ripple_colour = FAR if night else WHITE if time == "Noon" or monsoon else LIGHT
    for y in (35, 37, 39):
        x = stream.between(-2, 8)
        while x < COLS:
            length = stream.between(1, 3)
            canvas.run(x, y, length, ripple_colour)
            x += length + stream.between(7, 15)

    rocks = stream.chance(45)
    if rocks:
        x = stream.between(36, 46) if land_left else stream.between(6, 18)
        paint_rocks(canvas, stream, x, WOOD, FAR)

    palms = stream.pick([1, 2, 2, 3, 3, 4])
    tall = stream.between(19, 26)
    lean_name = stream.pick(["towards the sea", "towards the sea", "inland"])
    # Positions count from the land edge, so groups frame the view instead of crossing it.
    spots = [(stream.between(4, 8), tall), (stream.between(12, 17), tall - stream.between(3, 6)),
             (stream.between(58, 61), stream.between(13, 19)), (stream.between(0, 2), stream.between(12, 16))]
    for index in sorted(range(palms), key=lambda i: spots[i][1]):
        step, height = spots[index]
        x = step if land_left else COLS - 1 - step
        seaward = 1 if land_left else -1
        if index == 2:
            seaward = -seaward
        lean = seaward * stream.between(3, 8) * (1 if lean_name == "towards the sea" else -1)
        paint_palm(canvas, stream, x, height, lean)

    paint_shore_code(canvas, body, shore)

    facts = [["Time", time], ["Weather", "Monsoon rain" if monsoon else weather]]
    if night:
        facts.append(["Moon", moon])
    facts.append(["Palms", f"{NUMBERS[palms]}, leaning {lean_name}"])
    facts.append(["Fishing boats", "None out" if not boats else f"{NUMBERS[boats]} out"])
    if lighthouse:
        facts.append(["Lighthouse", "Lit" if night else "On the point"])
    elif not night:
        facts.append(["Birds", "None" if not birds else f"{NUMBERS[birds]} overhead"])
    else:
        facts.append(["Shore", "Rocks and sand" if rocks else "Open sand"])

    title = [time, "no boats" if not boats else f"{NUMBERS[boats].lower()} boat{'s' if boats > 1 else ''}"]
    if monsoon:
        title.append("monsoon")
    elif lighthouse:
        title.append("lighthouse")
    elif weather == "Cloudy":
        title.append("clouds")
    elif night:
        title.append("clear sky")

    palette = list(PALETTES[time])
    if monsoon:
        palette[:3] = MONSOON_SKIES[time]
    return ", ".join(title), palette, canvas.cells, facts


def character_for(colour):
    red, green, blue = (int(colour[i:i + 2], 16) for i in (1, 3, 5))
    brightness = (299 * red + 587 * green + 114 * blue) // 1000
    return RAMP[brightness * (len(RAMP) - 1) // 255]


def draw(ticket_id):
    title, palette, cells, facts = compose(ticket_id)
    characters = [character_for(colour) for colour in palette]
    return {
        "ticket": ticket_id,
        "title": title,
        "cols": COLS,
        "rows": ROWS,
        "palette": palette,
        "cells": cells,
        "ascii": ["".join(characters[cell] for cell in row) for row in cells],
        "facts": facts,
    }


def answer(raw):
    """The request body as bytes in, (status, reply) out."""
    try:
        if len(raw) > MAX_BYTES:
            raise TicketError("That file is too large to be a ticket. Choose the .svg file you downloaded.", 413)
        try:
            request = json.loads(raw.decode("utf-8"))
        except (ValueError, RecursionError):
            raise TicketError("The upload could not be read. Choose your ticket file and try again.") from None
        artifact = request.get("artifact") if isinstance(request, dict) else None
        if not isinstance(artifact, str):
            raise TicketError("No ticket file arrived. Choose your ticket file and try again.")
        return 200, draw(read_ticket(artifact))
    except TicketError as error:
        return error.status, {"error": str(error)}


class handler(BaseHTTPRequestHandler):
    timeout = 10

    def reply(self, status, body):
        data = json.dumps(body, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if status == 405:
            self.send_header("Allow", "POST")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def do_POST(self):
        length = self.headers.get("Content-Length", "")
        if not (length.isascii() and length.isdigit()):
            self.close_connection = True
            return self.reply(400, {"error": "The upload could not be read. Choose your ticket file and try again."})
        size = int(length)
        if size > MAX_BYTES:
            # Read some of what was sent so the browser can receive the answer before the socket closes.
            left = min(size, 16 * MAX_BYTES)
            while left > 0:
                chunk = self.rfile.read(min(left, MAX_BYTES))
                if not chunk:
                    break
                left -= len(chunk)
            self.close_connection = True
            return self.reply(*answer(b" " * (MAX_BYTES + 1)))
        self.reply(*answer(self.rfile.read(size)))

    def refuse_method(self):
        self.close_connection = True
        self.reply(405, {"error": "Send your ticket file with the upload button."})

    do_GET = do_HEAD = do_PUT = do_PATCH = do_DELETE = do_OPTIONS = refuse_method


class LocalServer(ThreadingHTTPServer):
    # On Windows, address reuse would let a second copy share the port without any error.
    allow_reuse_address = os.name != "nt"


def main():
    try:
        server = LocalServer(LOCAL_ADDRESS, handler)
    except OSError:
        raise SystemExit(f"Port {LOCAL_ADDRESS[1]} is already in use, so the drawing server did not start.") from None
    print(f"Drawing server on http://{LOCAL_ADDRESS[0]}:{LOCAL_ADDRESS[1]}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
