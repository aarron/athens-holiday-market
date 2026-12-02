"""Build the Athens Holiday Market flyer as a print-ready vector PDF.

Each year, edit the EVENT block below, then run:  python3 build.py
Writes <year>-athens-holiday-market-flyer.pdf next to this file (via Google
Chrome's headless print, which keeps the art as vectors and embeds the fonts).
"""
import os, subprocess
from html import escape

# ---- Edit each year -------------------------------------------------------
EVENT = {
    "year": 2026,
    "night1": ("Thursday,", "December 10th"),
    "night2": ("Friday,", "December 11th"),
    "hours": "5–9pm",
}
# ---------------------------------------------------------------------------

HERE = os.path.dirname(os.path.abspath(__file__))
INK = "#231f20"
DATES_X = 254.5  # centered under the title
PAGE_X = 175.5   # page center
RUBIK, ALICE = "'Rubik One'", "'Alice'"


def text(x, y, size, font, s, extra=""):
    return (f'<text x="{x}" y="{y}" font-family="{font}" font-size="{size}" '
            f'text-anchor="middle" fill="{INK}" {extra}>{escape(s)}</text>')


def svg():
    art = open(os.path.join(HERE, "art.svgfrag")).read()
    lines = [
        text(DATES_X, 164.23, 21.4, RUBIK, EVENT["night1"][0]),
        text(DATES_X, 188.79, 21.4, RUBIK, EVENT["night1"][1]),
        text(DATES_X, 211.03, 21.4, RUBIK, "&"),
        text(DATES_X, 235.6, 21.4, RUBIK, EVENT["night2"][0]),
        text(DATES_X, 260.17, 21.4, RUBIK, EVENT["night2"][1]),
        text(DATES_X, 282.36, 18.6, RUBIK, EVENT["hours"]),
        text(96.9, 338.5, 19.99, RUBIK, "SHOP LOCALLY"),
        text(96.9, 358.0, 19.99, RUBIK, "FOR THE"),
        text(96.9, 377.5, 19.99, RUBIK, "HOLIDAYS!"),
        text(PAGE_X, 410.47, 13.99, ALICE, "393 N. Finley St. off Prince Ave.", 'textLength="218" lengthAdjust="spacing"'),
        text(PAGE_X, 427.93, 12.0, ALICE, "GET DINNER & DRINKS BEFORE SHOPPING!", 'textLength="271" lengthAdjust="spacing"'),
        text(PAGE_X, 443.68, 13.0, ALICE, "bigcitybreadcafe.com • 706-353-0029", 'textLength="265" lengthAdjust="spacing"'),
    ]
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="351pt" height="459pt" viewBox="0 0 351 459">\n'
        '<rect width="351" height="459" fill="#fff"/>\n' + art + "\n" + "\n".join(lines) + "\n</svg>"
    )


def main():
    html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{{font-family:'Rubik One';src:url(fonts/RubikOne-Regular.ttf)}}
@font-face{{font-family:'Alice';src:url(fonts/Alice-Regular.ttf)}}
@page{{size:351pt 459pt;margin:0}}
html,body{{margin:0;padding:0}}
svg{{display:block;width:351pt;height:459pt}}
</style></head><body>{svg()}</body></html>"""
    page = os.path.join(HERE, ".flyer.html")
    open(page, "w").write(html)
    out = os.path.join(HERE, f"{EVENT['year']}-athens-holiday-market-flyer.pdf")
    chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    subprocess.run(
        [chrome, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
         "--virtual-time-budget=5000", f"--print-to-pdf={out}", f"file://{page}"],
        check=True, capture_output=True,
    )
    os.remove(page)
    print("Wrote", out)


if __name__ == "__main__":
    main()
