# Projects page

`index.html` lists the projects in `projects.js`, the one file to edit. There is no build step.

[![The projects page](screenshot.jpg)](https://preetiv-ai.github.io/preetiv-ai/projects/)

[Open the live page](https://preetiv-ai.github.io/preetiv-ai/projects/)

- **Add a project:** add a line to `projects.js`. Put a 600 x 375 screenshot in `shots/<id>.jpg` and set `"shot": true`.
- **Add its demo:** copy the static page to `demos/<id>/` and set `"demo": "demos/<id>/"`. For a demo hosted elsewhere, use its full address, such as `https://preetiv-ai.github.io/photo-search/`.
- **Link to its code:** set `"code"` to the repository address.
- **Link to one demo:** `projects/#demo=<id>`.
- **Add its data source** to `credits.html`.

Demos over 10 MB are left out to keep this repository small.
