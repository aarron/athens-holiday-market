# Big City Bread flyer

The print flyer / newspaper ad Big City Bread Cafe runs for the market. The
original was a Canva file (`source/big-city-bread-2024-canva.pdf`); in 2026 it
was rebuilt here as a vector PDF so it prints sharp at any size and the dates
are set in the right font.

- **Size:** 4.875 × 6.375 in (scales up to letter with thin side margins)
- **Fonts:** Rubik One (dates, "Shop locally") and Alice (address), both OFL,
  in `fonts/`, embedded in the PDF
- **Art:** tree, title, stars, gray band and the Big City Bread logo, traced
  to vector paths in `art.svgfrag`

## Next year

1. Edit the `EVENT` block at the top of `build.py` (year, the two nights, hours).
2. Run `python3 build.py` (needs Google Chrome installed).
3. Send `<year>-athens-holiday-market-flyer.pdf` to Big City Bread.

Check the weekday matches the date before sending. Address, phone and website
lines are in `build.py` too, if those ever change.

`trace.py` regenerates `art.svgfrag` from the images in `source/`; only needed
if the artwork itself changes (needs `brew install potrace` and Pillow).
