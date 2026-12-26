# Stahlbaum

The display typeface of The Nut, drawn for this project and named after Marie's family in E. T. A. Hoffmann's tale.

- `Stahlbaum` sets titles, `Stahlbaum Initials` sets the tall first letter.
- One variable axis (`wght`) runs from Evening, 100, to Midnight, 900. At midnight the letters bend, leave the baseline, and the initials grow curls.
- Latin with accents, Cyrillic for Russian, Ukrainian, Belarusian and Bulgarian, figures, currency, arrows, guillemets, the numero sign, two notes, a star and a snowflake.

## Files

- `Stahlbaum-1.001.woff2` and `StahlbaumInitials-1.000.woff2` for the web. The matching `-v1.ttf` files are for desktop apps.
- Change `FILE_VERSION` in the build script when publishing an updated font.
- `source/build.py` and `source/cyrillic.py` rebuild the font from the two source files next to them: `python3 build.py . OUT_DIR` (fontTools and brotli).

## Licence

SIL Open Font License 1.1, see `OFL.txt`. Stahlbaum is a modified version of two open typefaces: Bigelow Rules by Astigmatic (capitals, figures) and Imbue by The Imbue Project Authors (small letters, signs). The Cyrillic is new. `FONTLOG.txt` lists the changes.
