Rebuilds `art.js` from the store images in `fusion-ascent/media`. Needs Python with `opencv-python-headless`, `numpy` and `pillow`.

Run from an empty working folder, in order:

    python3 <repo>/fusion-ascent/combat-sample/src/1_cut.py      # cuts out Fern and the moth
    python3 <repo>/fusion-ascent/combat-sample/src/2_paint.py    # paints the glade and the ballista
    python3 <repo>/fusion-ascent/combat-sample/src/3_pack.py <repo>/fusion-ascent/combat-sample
