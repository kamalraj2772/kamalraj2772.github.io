# Kamal Raj M, portfolio

Source of https://kamalraj2772.github.io, a static site on GitHub Pages. No framework and no trackers.

## Change the content

All the words live in one file: `tools/content.py`. Edit it, then rebuild every page:

```
python3 tools/build.py
```

The builder needs Python 3 with Pillow. With fontTools and Brotli installed, the drawings also carry the site font.

To look at it locally:

```
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening the files directly won't work, because the 3D scenes load data files.

### Add photos to a project or job

1. Save the photo as WebP in `assets/photos/`.
2. In `tools/content.py`, add `(PH+'your-photo.webp', 'What it shows')` to that entry's `gallery` list.
3. Run the builder.

## What is where

| Path | What it is |
| --- | --- |
| `index.html`, `projects/`, `experience/`, `404.html` | Built pages. Don't edit these by hand |
| `tools/` | Content, page builder and the drawn covers |
| `tools/repos.json` | Repo details shown when GitHub can't be reached |
| `css/style.css` | All styles. The colours are the variables at the top |
| `js/terrain.js` | The LiDAR-style scan of the QSLAM mission |
| `js/model.js` | The Omni-AGV 3D model and its wheel kinematics |
| `js/planner.js` | The live route-planning demo on the iQube page |
| `js/mission-data.js`, `assets/data/` | The logged QSLAM run, its terrain, and the Omni-AGV frame |

## Where the data comes from

- The QSLAM replay is run `report_1401` from [SIH-26126](https://github.com/kamalraj2772/SIH-26126), on the elevation file used by the simulator. Heights are drawn at twice their real scale.
- The Omni-AGV frame is the mesh from [Omni-AGV](https://github.com/kamalraj2772/Omni-AGV). Its wheels and motors are redrawn at the sizes measured from that mesh.
- The planner demo was written for this site. It is not iQube software.

Typeface: [Sora](https://fonts.google.com/specimen/Sora), SIL Open Font License.
