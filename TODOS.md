# TODOs

## Replace TweenMax / GSAP with an open-source alternative (done: Anime.js)

The demo bundled `js/TweenMax.min.js`, GSAP **1.20.3** (2017): 115 KB raw, about 38 KB gzipped.
GSAP has been free since 2025 (after Webflow bought it), but it uses GreenSock's own proprietary licence, **not an open-source licence**.

Candidates (all MIT or built into the browser):

| Option | Licence | Size (min+gzip, approx.) | Notes |
|---|---|---|---|
| **Web Animations API** | built in | 0 KB | `element.animate()`, `.finished` promise, `.reverse()`. No stagger helper; use a delay per element. |
| **Motion** (motion.dev) | MIT | ~2.5 KB (`animate` mini) to ~18 KB | `stagger()`, sequences, springs, `scroll()`. Runs on WAAPI where possible. Best pick for the tilt effect / larger projects. |
| **Anime.js v4** | MIT | ~10–25 KB (modular) | API closest to GSAP (`animate`, `createTimeline`, `stagger`, `outQuint` easings). Easiest line-by-line port of `demo.js`. |
| tween.js | MIT | ~3 KB | Only tweens numbers; you write to the DOM yourself. Too low-level here. |
| Theatre.js | Apache-2.0 | large | Visual timeline editor. Overkill. |

No longer actively developed: Popmotion (became Motion), Velocity.js. mo.js has had little maintenance.

- [x] Decide: Anime.js 4.5 for `demo.js` (closest to GSAP, easiest port). `js/anime.min.js` is a slim build of `animate`/`stagger`/`utils`, 15.7 KB gzipped. CSS-only stays as `index-css.html`.
- [x] Port the menu animations and `TiltFx` (background tilt) to Anime.js. See `DOCUMENTATION.md` §5 for the mapping.
- [x] Remove `js/TweenMax.min.js`

## Template (`template.html`, see `TEMPLATE.md`)

- [x] Replace Codrops' Typekit kit (`zjs0dpp`) with your own fonts. The Zope page loads UnifrakturMaguntia (title), Cinzel (headlines) and Lato (body) from `/assets/google-fonts` via the `fonts` config (`TEMPLATE.md`). The static `template.html`/`index*.html` load the same fonts self-hosted from `fonts/` (from the `@fontsource` npm packages, OFL).
- [x] Pin Leaflet: `multibox.js` loads unpkg with SRI hashes; the Zope product self-hosts it (`static/leaflet`)
- [x] Map consent (DSGVO/TDDDG): `multibox.js` fetches nothing from other servers (tiles, Leaflet CDN) before consent. A banner on the first visit (*No maps* / *Allow maps*, privacy policy link); the answer stays in the cookie `multibox_consent` for `privacy.consentYears` years (default 1; Zope: Settings tab *Map consent: years*, *Privacy policy*). After *No maps* each box offers *Load map*. A link to `#privacy-settings` asks again. English or German texts by `lang`. Same-origin tiles: no banner (`TEMPLATE.md` §4e)
- [ ] Choose an OSM tile provider for production (the `tile.openstreetmap.org` usage policy limits heavy use). Postponed until the site is really hosted (for now it's a playground). Candidates: Stadia Maps, MapTiler, self-hosted Protomaps.
- [ ] Optional: render the page at build time (e.g. a small Node/Vite script) so the content is in the HTML for SEO / no-JS
- [x] Optional: background tilt (`TiltFx`) as a config option: `background.tilt` (`TEMPLATE.md` §2). Done with CSS transitions in `template.css` + `multibox.js`, no animation library.

## Zope product (`Products.Codrops` in zope-codrops)

### Split Codrops into products (one step at a time)
Pull the standalone components out of `Products.Codrops` as their own develop eggs with short names, in `~/Codrops/Zope/src/`. Each one first left an alias module at its old path (e.g. `Products/Codrops/carousel.py`), so objects stored in `Data.fs` under the old class path still loaded; these are gone since the `zodbupdate` migration.
- [x] Step 0: `Products.Base`, the shared helpers (`items`: `set_schema_defaults`, `redirect`, `folder_options`, `Item`; `fields.Color`; `browser.urls.Resources`, one per `++resource++` folder; `browser.forms`: the ZMI widgets, `ZMIEditForm`, `ZMI_FORM`)
- [x] Step 1: `Products.Carousel` (product `Carousel`, `++resource++carousel`, `asset_urls()` for pages that embed carousels). Add forms are now under `manage_addProduct/Carousel/`; the permission keeps its name `Codrops: Add Carousel`. Slide images no longer fall back to files in Codrops' `static/` (nothing stored used that)
- [x] Step 2: `Products.HeaderNav` (product `HeaderNav`, `++resource++headernav`, `asset_urls()`). The shared parts went to `Products.Base`: `icons`, the Bootstrap Icons font (`++resource++base`, `browser.icons_css_url`), `browser.links` (`link_url`, `target_attrs`, `LinkRendering`, `ParentRedirect`, `ON_PAGE`, `SIDEBAR_TOGGLE`), `interfaces.ILinkItem` and the field factories `Image`, `Link`, `Target`, `Icon`. A Nav Menu lists a Section Stage's sections through the `IMenuSource` adapter Codrops registers (`StageMenuSource`), so HeaderNav doesn't import Codrops. Add forms under `manage_addProduct/HeaderNav/`; the permission keeps its name `Codrops: Add Header Navigation`. Hand-written help: `help/HeaderNav.md`, `NavMenu.md`, `NavButton.md`
- [x] Step 3: `Products.Sidebar` (product `Sidebar`, `++resource++sidebar`, `asset_urls()`). `sidebar_effects.py` is now `Products.Sidebar.effects`, the transitions vocabulary `Products.Sidebar.Transitions`. Codrops' Page Layout uses the Sidebar's `@@index` view to put header and main content inside the sidebar's layout. Add forms under `manage_addProduct/Sidebar/`; the permission keeps its name `Codrops: Add Sidebar`. Hand-written help: `help/Sidebar.md`, `SidebarTransition.md`
- [x] Step 4: `Products.Stage` (product `Stage`, `++resource++stage`, `asset_urls()`; `stage_transitions.py` is now `Products.Stage.transitions`). The registry: `Products.Base.interfaces.IEmbed`, a multi-adapter of (component, request) with `html()` and `assets()` (`browser.embed`: `ViewEmbed`, `embeddable`, `embed`, `merge_assets`). The Carousel (`CarouselEmbed`) and Codrops' Card Grid (`CardGridEmbed`) register one; a Stage Section takes Zope's types plus every embeddable component, so the Stage imports neither. It depends on `Products.HeaderNav` (the header above it, `StageMenuSource` moved along). `merge_assets(..., base=url)` loads each static file once from the page's URL (the Page Layout uses it too). Add forms under `manage_addProduct/Stage/`; the permission keeps its name `Codrops: Add Section Stage`. Hand-written help: `help/SectionStage.md`, `StageSection.md`
- [x] Page Layout: the main slot takes every embeddable component (`IEmbed`), and so does its *Add* list; the Section Stage registers one too (`StageEmbed`, without its own header's assets), its sections don't take stages
- [ ] Stay in Codrops: Multibox Site and boxes, Card Grid / Cards, Page Layout. Generic Content maybe later; it's the largest piece
- [x] At the end: migrate `Data.fs` to the new class paths and delete the alias modules. Done on 2026-11-24 with `bin/zodbupdate -f var/filestorage/Data.fs`, run with Zope stopped (buildout's `zopescripts` part). The rename rules come with each product (`renames.py`, registered as a `zodbupdate` entry point), so another `Data.fs` (e.g. a backup) migrates the same way. The backup is `var/filestorage/Data.fs.before-zodbupdate-2026-11-24`. Afterwards no current record named an old path, and all 233 objects loaded, none broken
- [ ] Optional: pack the `Data.fs`. Older revisions in the undo history still name the old class paths (they show up broken in Undo/History); packing removes them, along with the undo history
- [x] Afterwards: rename the `codrops-` CSS classes in `Products.Base` to its own prefix: `base-color` (colour widget, `forms.py`, `zmi_form.pt`) and `base-help` (Help tab, `help.pt`)

### All products
- [x] Add forms showed an error page for an empty, invalid or taken id (and for Content of an unknown type, or a second Content Types). Every add form of Codrops, Carousel, HeaderNav, Sidebar, Stage and Theming now comes back with *Not added: …* and what was typed; nothing is stored (`Products.Base.adding.add_errors`). Their edit views already showed their own errors. `tests/test_add_errors.py` in Codrops and Theming (`Products.Base.testing.AddFormChecks`)

### Online help (for developers in the ZMI)
- [x] Field help: a `description` on every schema field that isn't self-explanatory (shown under the field in the edit forms)
- [x] Help tab (`@@help`, `Products.Base.browser.help`) on every Codrops and Carousel type: class docstring, hand-written `help/<Class>.md` of the product, a field reference generated from the schemas, the views registered for the object
- [x] Hand-written help for the Carousel and the Carousel Slide
- [x] Hand-written `help/<Class>.md` for every type: the Codrops types (Multibox Site and its five boxes, Card Grid, Card, Teaser, Page Layout, Content Types, Content Type, Content), plus Menu Item, Nav Buttons, Sidebar Item and Sidebar Transitions. `test_help.py` fails for a registered type without one
- [x] Generic Content (`Content`) is covered by the Help tab test too (the test adds a Content Type for it)
- [x] Help tab on the Theming types too, with a hand-written `help/<Class>.md` each (they keep their data in their own attributes, so the generated field reference is empty, except for the CSS Property Group, whose schema is `IGroupMetadata`). `Products.Theming` now depends on `Products.Base`; its `tests/test_help.py` fails for a type without help
- [ ] Later: an external docs site (Sphinx or VitePress) from `docs/concepts/` and the `help/*.md` files

### Header Navigation
- [ ] Header with more than one line
- [ ] Hide only part of the header on scroll

### Sidebar
- [ ] More Codrops sidebar demos: Blueprint-SlidePushMenus, MultiLevelPushMenu, MultiLevelMenu
- [ ] Menu from a folder as source (like the header's)

### Carousel
- [ ] Fallback when the font stylesheet doesn't load
- [x] Option to hide the arrows and the indicators: *Arrows* and *Indicators* on the Edit tab (`show_arrows`, `show_indicators`, on by default, also for carousels stored before and embedded ones). Swiping, the arrow keys and autoplay's pause button stay. `tests/test_carousel.py`
- [ ] Caption below the image (not only over it)

### Card Grid
- [ ] Masonry layout (Bootstrap's needs a JavaScript library; CSS `grid-template-rows: masonry` is not in all browsers yet)
- [ ] Tabs in the card header that switch the card's content (now plain links, active only for the current page)
- [x] Check in the Edit tab that the small breakpoint is below the medium one: with a medium layout, *Small: below* must be less than *Medium: below* (defaults count; px against rem/em at 16px per rem), or the form comes back with a message and saves nothing (`cards.check_breakpoints`, `tests/test_cards.py`)
- [ ] Card Grids inside a Card Grid
- [ ] Spans with automatic columns: when fewer columns fit than an item spans, the grid can get wider than its place (between the medium and the small width)
- [ ] Concept doc `docs/concepts/card-grid.md`

### Generic Content (`docs/concepts/generic-content.md`, steps 1–12 done)
- [ ] Changing a locked type checks all affected content on every save; fine for now, an index or a background check if the amount of content grows
- [ ] Export and import of the content itself (now only the type definitions)
- [ ] Restrict where Content can be added (now anywhere), e.g. only in folders that allow it like the Card Grid's items
- [ ] Line-based fields of Card/Teaser/Carousel (`Links`, …) become proper lists instead of multi-line text
- [ ] Run the components' own checks (e.g. CSS lengths) for embedded Card/Teaser/Carousel too (now only in their own edit forms)
- [ ] An index of references instead of scanning the values of all content before a delete, if the amount of content grows
- [ ] Attachments (images) in rich text; Trix's are switched off for now
- [ ] Optional: `nh3` instead of our own HTML cleaner (`richtext.py`), if the allow-list ever needs attributes or more tags
- [ ] Review the `ContainerAssertions` for `datetime` types (restricted code can read them in the whole instance)
- [ ] Test the editors (LiteVue) in the browser automatically; so far checked by hand with Puppeteer on saved pages

### Multibox Site
- [x] The *Add Multibox Site* form was published as `addSite` (`registerClass` took the DTML file's name). It is `manage_addProduct/Codrops/manage_addMultiboxSiteForm` now, like the other `manage_add*Form`s; the file is `www/addMultiboxSite.dtml`. `tests/test_site.py`

### Theming (`Products.Theming`, found while writing its help)
- [x] `render_css` of every type returns complete CSS: the six that returned bare declarations (Color Palette, Status Colors, Surface Colors, Size Scale, Shadows, Gradients) now wrap them in `:root { }` like the others (`Products.Theming.css.root_rule`), so `render_full_theme` and the types' Preview tabs get valid CSS. Gradients' `@supports` block stays outside and sets `--gradient-space` on `:root` instead of `:where(html)`, which lost to the empty `:root` value. `tests/test_css.py` parses each output and the full theme with tinycss2
- [x] `manage_addGroup` (Sizes, Surface Colors, Shapes, Shadows, Gradients), `manage_addPreset` (Perforated Sheet) and `manage_addCategory` (Status Colors) refuse an id that exists (`ValueError`, like their other checks) instead of replacing it with an empty group or the defaults; Status Colors no longer lists a category twice. `tests/test_groups.py`
- [x] No way to delete or reorder groups, presets or Status Colors categories in the ZMI. Each type's form now has *Order and delete* (a position and a *Delete* box per entry, *Save order*); one shared `groups.arrange` checks first (numbers, and the ids still the stored ones) and changes nothing on an error. `tests/test_arrange.py`
- [x] Typography Scale: `render_css` wrote the font roles' `@import url(...)` lines after the `:root` block, where browsers ignore them. They come first now, and `render_full_theme` moves every `@import` to the top of the joined theme (`hoist_imports`)
- [x] Perforated Sheet: the Presets tab is one form, so *Save all presets* saves every preset (it was a form per preset); `render_full_theme` collects it (`STYLE_META_TYPES`). Coloris, the colour picker of its form and of Surface Colors, Color Palette and Status Colors, is self-hosted as `++resource++theming/coloris-0.25.1/` instead of jsDelivr `@latest`
- [x] Gradients: no form called `manage_setGroupDemoFilter`, and a group's `demo_bg` couldn't be changed after it was added. Each group's form now has its mode's preview setting (*Demo filter* for `background`, *Demo background* for `filter`), saved with *Save group*; `manage_setGroupDemoBg` joins `manage_setGroupDemoFilter` for scripts. `tests/test_forms.py`, `tests/test_groups.py`
- [x] CSS Property Group: rows from a starter kept their own selector, so changing *CSS output selector* later only moved rows without one; now rows on a group selector follow the group (only `*` stays a row's own scope), older stored rows too (`validation.row_scope`). `extra_css` is editable as *Other CSS* (balanced brackets required); the editor's `<style>` no longer escapes `<`/`>` (the media starter's `@custom-media` rules were lost in the preview); the add form's starter list comes from `starters.STARTER_LIST`; the stray `examples/preview_borders.pt` is gone; `preview_template_path` has a class default, so the startup warning is gone. `tests/test_cssprops.py`
- [x] Color Palette: `resetOverrides` was defined twice; `setOverride` now also treats the generated colour with its alpha as no override; new seeds clear the roles of families they drop (and `getRole` ignores such a role stored before); the Documentation tab no longer calls `render_all_palettes` an External Method (it points to `render_full_theme`). `tests/test_palette.py`
- [x] Size Scale: the new-entry rows of `sizes_form.zpt` were one column off from the header (the key input sat under *Variable*). Shapes, Shadows, Gradients and Surface Colors had the same rows; all five line up now, and the *Variable* cell shows the prefix. `tests/test_forms.py`
- [x] Values weren't validated in the simple group types (Sizes, Surface Colors, Shapes, Shadows, Gradients). Now every field is checked before anything is saved (`groups.save_group`): keys, group ids and prefixes are CSS identifiers; a value is one CSS value (no `;`, `!important` or `{ }`, brackets closed, no `</style>`), not empty; a new row's key must not exist. Syntax only: whether it's a colour or a length isn't checked. `tests/test_values.py`
- [x] Wrong input in a Theming form gave a 500 error page (e.g. Color Palette seeds that aren't `--name: #hex;` lines). Now the form comes back with *Not saved: …*, nothing is stored, and what was typed stays in the fields (`forms.form_errors` on the `manage_*` methods of all 14 forms); hex seeds and overrides are checked too. Scripts still get the `ValueError`. `tests/test_form_errors.py`
- [x] The *Home* link of every Theming tab went to `<object>/manage_main`, the folder's listing borrowed through acquisition under the object's URL, so *Select type to add* and the item links didn't work from there. It goes to the folder now. `tests/test_home_link.py`

### Privacy (DSGVO / TDDDG)
- [ ] Consent component once there is more than the map (analytics, YouTube or other embeds): CookieConsent v3 (orestbida, MIT, self-hosted) as a small product, with categories *necessary* and *external media*; the map banner of `multibox.js` becomes its *external media* category
- [ ] Banner texts configurable (now English or German built into `multibox.js`)
- [ ] Privacy policy (Datenschutzerklärung) naming the OSM Foundation (or the chosen tile provider) as a recipient, and an Impressum
- [ ] Self-hosted tiles (e.g. Protomaps) would make the map's consent unnecessary; decide together with the tile provider above

### Deployment
- [ ] Change `user = admin:admin` in `buildout.cfg` before deploying

## Known issues

- [x] Original demos (`index.html`, `index-css.html`), mobile (< 53em): `.content__title` / `.content__tagline` were hidden behind `.background`. Fixed with `position: relative` on both in `css/base.css`.
- [x] `TiltFx.layout()` hardcoded `img/1.jpg`. It now reads the image from `.background` with `getComputedStyle()`.
