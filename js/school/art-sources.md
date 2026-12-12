# School Tour art notes

The seven pop-up rooms are **original, game-style reimaginings**. They are
not a map of the school or a guide to the real facilities. The source
photographs were viewed as reference only; there are no photo, logo, font,
model or recording downloads when opening a scene. All surfaces, figures
and motion in these models are built from code. There are no photographed
people or reproductions of the school crest.

## Public visual references

DGJS [Facilities](https://www.dgjs.edu.hk/?cat=5),
[second gallery page](https://www.dgjs.edu.hk/?cat=5&paged=2) and
[third gallery page](https://www.dgjs.edu.hk/?cat=5&paged=3).
Individual facility pages and examples consulted:

| Model | References and design cues |
| --- | --- |
| [Tree of Life](https://www.dgjs.edu.hk/?p=12601) | [Folded-paper canopy and curved wood](https://www.dgjs.edu.hk/wp-content/gallery/facilities-treeoflife/p1520118.jpg), [blue waves and two-tone green floor](https://www.dgjs.edu.hk/wp-content/gallery/facilities-treeoflife/p1520129.jpg), [cushions](https://www.dgjs.edu.hk/wp-content/gallery/facilities-treeoflife/p1520142.jpg). |
| [Roof Garden](https://www.dgjs.edu.hk/?p=642) | [Green turf and louvres](https://www.dgjs.edu.hk/wp-content/gallery/facilities-dgjsroofgarden/dgjsroofgarden_1.jpg). The toy towers and play equipment are invented. |
| [Swimming Pool](https://www.dgjs.edu.hk/?p=624) | [Tall windows, blue seating and red/blue lane floats](https://www.dgjs.edu.hk/wp-content/gallery/facilities-swimmingpool/swimmingpool001.jpg), [numbered starting blocks](https://www.dgjs.edu.hk/wp-content/gallery/facilities-swimmingpool/swimmingpool003.jpg). |
| [Outdoor Basketball Court](https://www.dgjs.edu.hk/?p=686) | [Green apron, terracotta playing surface and school wing](https://www.dgjs.edu.hk/wp-content/gallery/facilities-outdoorbasketballcourt/outdoorbasketballcourt003.jpg), [mesh and green backboards](https://www.dgjs.edu.hk/wp-content/gallery/facilities-outdoorbasketballcourt/outdoorbasketballcourt006.jpg). |
| [Middle Garden](https://www.dgjs.edu.hk/?p=615) | [Orange surface and climbing pyramid](https://www.dgjs.edu.hk/wp-content/gallery/facilities-middlegarden/middlegarden001.jpg), [playhouse and yellow markings](https://www.dgjs.edu.hk/wp-content/gallery/facilities-middlegarden/middlegarden003.jpg), [mural and trees](https://www.dgjs.edu.hk/wp-content/gallery/facilities-middlegarden/middlegarden004.jpg). |
| [Assembly Hall](https://www.dgjs.edu.hk/?p=603) | [Maple stage, curtains and piano](https://www.dgjs.edu.hk/wp-content/gallery/facilities-dgjsassemblyhall/juniorassemblyhall_1.jpg), [music stands](https://www.dgjs.edu.hk/wp-content/gallery/facilities-dgjsassemblyhall/juniorassemblyhall_2.jpg). |
| [Entrance Courtyard](https://www.dgjs.edu.hk/?p=604) | [Bronze lettering and pale facade](https://www.dgjs.edu.hk/wp-content/gallery/facilities-entrancecourtyard/entrancecourtyard002.jpg), [seating, green canopy and glazed gallery](https://www.dgjs.edu.hk/wp-content/gallery/facilities-entrancecourtyard/entrancecourtyard_3.jpg). |

## Drawing budget

The host creates one room at a time and owns its disposal. Each room uses
one opaque mesh, a vertex-alpha contact-shadow layer and at most two small
moving meshes. Shared primitive templates are discarded after assembly.
The tour clock drives motion; no model registers an animation loop.

Run `node --test js/school/art.test.js` to enforce four or fewer art draws,
at most 11,000 triangles, at most 1 MiB of vertex and index data per room,
texture-free teardown, and a clear walk from spawn to each star. The budget
excludes the player and navigation UI.
