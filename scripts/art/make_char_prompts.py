"""Writes the character pose-sheet prompt files (docs/art/prompts/c-<char>-<sheet>.txt)."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "docs" / "art" / "prompts"

LOOKS = {
    "bram": "a stocky stone-fisted dock porter: tan skin, short spiky dark brown hair, yellow headband with trailing tails, orange sleeveless vest over a white undershirt, yellow cloth belt, wide navy pants, dark brown boots, and big grey rock-like gauntlets on both fists",
    "suzu": "an agile rooftop runner girl: fair skin, very long dark purple high ponytail, teal cropped jacket, white baggy pants with teal stripe, pink scarf with long trailing ends, pink-and-black sneakers, fingerless dark gloves and a small brass wind-chime charm on her belt",
    "eko": "a lighthouse-watch archer: light skin, brown hair tied in a short ponytail, yellow headband, green hooded tunic with a brown leather belt and quiver of arrows on the back, brown pants, tall brown boots, holding a small wooden short bow",
    "gunda": "a huge boiler-room wrestler: dark brown skin, shaved head with a short black beard, red sleeveless top, thick grey pants, black boots, and heavy steel bracers covering both forearms",
    "tink": "a small clockwork-workshop apprentice girl: light skin, messy orange-red short pigtails, teal goggles pushed up on the forehead, white t-shirt, mustard-yellow overalls with a tool pouch, brown boots, holding a big steel wrench",
    "pell": "a greenhouse herbalist girl: light skin, long leaf-green ponytail with a small leaf hair clip, pink short-sleeved top, beige pants, green sash with a little herb pouch, light brown shoes, small leaves trailing from her sleeves",
}

SPECIALS = {
    "bram": ("Ground Wave: kneels and slams both rock fists into the ground", "Rock Uppercut: leaps upward with a rising uppercut", "Hammer Drop: raises both fists high then smashes them down in front"),
    "suzu": ("Star Wheel: whips her arm forward throwing a star-shaped blade", "Whirl Kick: spinning rising kick", "Slide Kick: low sliding kick along the ground"),
    "eko": ("Rapid Arrow: draws the bow fully then releases an arrow", "Back-flip Kick: kicks upward while flipping backward", "Thunder Orb: holds the bow up and conjures a crackling orb"),
    "gunda": ("Tackle Grab: lunges forward with both arms open to grab", "Sky Slam: jumps upward hugging an invisible opponent overhead", "Quake Stomp: lifts one knee high and stomps the ground"),
    "tink": ("Wind-up Mouse: crouches and releases a tiny clockwork mouse forward", "Spring Jump: springs upward from springs on her boot soles, wrench raised", "Gear Mine: kneels and plants a gear-shaped mine in front"),
    "pell": ("Petal Dart: flicks a spinning flower petal forward", "Vine Whirl: spins with a green vine whip sweeping upward", "Sprout Heal: kneels with hands on the ground, glowing green sprouts rising"),
}

RULES = """Art rules (follow exactly):
- Crisp pixel art sprite sheet with a clear chunky pixel grid, every art pixel the same size. No blur, no anti-aliasing, no gradients, no 3D look.
- Every figure has a 1-pixel dark plum outline (#1a1220). Warm key light from the upper left, cool purple shading on the lower right, 2-3 shading steps per material.
- The background is ONE flat solid magenta color (#ff00ff) everywhere. No floor, no cast shadows, no grid lines, no frames, no text, no numbers, no labels, no effects that touch other poses.
- Side view, the character always FACES RIGHT. Chunky proportions, about 3 heads tall.
- The SAME character with the SAME outfit, colors and proportions in every pose. Every pose is drawn at exactly the same scale (a standing pose fills about 75% of its cell height).
- Poses are laid out in a strict grid: {cols} columns and {rows} rows, read left to right, top to bottom. Each pose is centered in its own cell with generous empty magenta space around it, and no pose ever overlaps or touches another pose. Feet of every grounded pose sit on the same baseline near the bottom of its cell."""

SHEETS = {
    "a": (4, 4, [
        "idle stance, fists up, breathing in", "idle stance, breathing out (body 1 pixel lower)",
        "walk cycle frame 1: left leg forward", "walk cycle frame 2: legs passing",
        "walk cycle frame 3: right leg forward", "walk cycle frame 4: legs passing",
        "run cycle frame 1: leaning forward, long stride", "run cycle frame 2: airborne mid-stride",
        "run cycle frame 3: other leg long stride", "run cycle frame 4: airborne mid-stride",
        "jump rising: knees tucked, arms up", "jump falling: legs extended down",
        "guard: arms crossed in front of the face, braced", "hurt: head snapped back, flinching",
        "hurt hard: bent over from a body blow", "knocked flying: body horizontal in mid-air, limbs flailing",
    ]),
    "b": (4, 4, [
        "first punch wind-up", "first punch extended (quick jab)",
        "second punch wind-up", "second punch extended (straight with other arm)",
        "finishing strike wind-up", "finishing strike fully extended (strongest hit)",
        "running attack wind-up, leaning forward", "running attack lunging forward, body low",
        "jump kick in mid-air, leg extended forward", "lying flat on the back on the ground",
        "getting up: sitting up on one knee", "getting up: almost standing",
        "bending down to pick something up", "holding a wooden crate overhead with both hands",
        "throwing: arms swinging back with crate", "throwing: arms forward after releasing (empty hands)",
    ]),
    "c": (4, 3, None),
    "d": (3, 2, [
        "crouching low, reaching down to the floor with both EMPTY open hands",
        "standing, both arms raised straight overhead with EMPTY open palms facing up, as if carrying something above the head",
        "walking with both arms raised straight overhead, EMPTY open palms (left leg forward)",
        "walking with both arms raised straight overhead, EMPTY open palms (right leg forward)",
        "throw wind-up: both EMPTY hands pulled back behind the head, leaning back",
        "throw release: both arms thrust forward and slightly up, EMPTY open hands, leaning forward",
    ]),
}
D_NOTE = "IMPORTANT: the hands hold NOTHING. Do not draw any crate, box, rock or carried object anywhere in this sheet; the game draws the carried object separately."


def sheet_c(char: str) -> list[str]:
    fwd, up, down = SPECIALS[char]
    return [
        f"special 1 wind-up: {fwd}", f"special 1 release: {fwd}",
        f"special 2 wind-up: {up}", f"special 2 peak: {up}",
        f"special 3 wind-up: {down}", f"special 3 impact: {down}",
        "victory pose 1: fist raised high, triumphant", "victory pose 2: proud stance, grinning",
        "walking while holding a wooden crate overhead (left leg forward)", "walking while holding a wooden crate overhead (right leg forward)",
        "charging power: crouched, fists clenched", "dizzy: wobbling with eyes closed",
    ]


def write(char: str, sheet: str) -> None:
    cols, rows, poses = SHEETS[sheet]
    poses = poses or sheet_c(char)
    lines = [
        f"Create one pixel-art sprite sheet image ({cols}x{rows} grid of poses) for an ORIGINAL 2.5D side-view beat-em-up game.",
        f"The character is {LOOKS[char]}.",
    ]
    if sheet != "a":
        lines.append("The attached reference image is this same character's earlier sheet: match its design, colors, outfit, pixel size and scale exactly.")
    lines.append("")
    lines.append(RULES.format(cols=cols, rows=rows))
    lines.append("")
    if sheet == "d":
        lines += [D_NOTE, ""]
    lines.append("Poses in order:")
    lines += [f"{i + 1}. {p}" for i, p in enumerate(poses)]
    OUT.joinpath(f"c-{char}-{sheet}.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    if sheet != "a":
        OUT.joinpath(f"c-{char}-{sheet}.refs").write_text(f"docs/art/raw/c-{char}-a.png\n", encoding="utf-8")


for c in LOOKS:
    for s in SHEETS:
        write(c, s)
print("ok")
