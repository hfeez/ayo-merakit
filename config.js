// Edit these values to point to YOUR public GitHub repo.
// repo       = "username/repository"
// branch     = branch name (usually main)
// path       = sub-folder inside the repo that holds the category folders ("" = repo root)
// categories = display order of the category tabs (folder names). Other folders are added automatically.
// libBase    = RECOMMENDED. Folder on this site that holds the LDraw library (made with tools/make-ldraw-site.py), or any URL with CORS.
//              Parts are fetched only when a model needs them and cached in the browser, so there is no big download.
// libZip     = FALLBACK (used only if libBase is missing). File in this site (made with tools/make-ldraw-lib.py). On the first visit it is downloaded automatically
//              and stored in the browser. Set to '' to ask users to import complete.zip themselves.
// Each category folder holds  name.io  and a same-name thumbnail  name.jpg
window.TEACHER_CONFIG = {
  repo: 'hfeez/io-project',
  branch: 'main',
  path: '',
  categories: ['CR', 'CT', 'EV3', 'SPIKE', 'WEDO'],
  libBase: 'ldraw/',
  libZip: 'ldraw-lib.zip'
};
