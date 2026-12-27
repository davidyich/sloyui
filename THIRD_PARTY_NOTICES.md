# Third-party notices

Sloy UI is an independent React UI library. [MIT](LICENSE) applies to its original implementation. Third-party code and fonts retain the licenses below; this repository does not grant trademark rights.

| Material | Authors / rights holders | Use | Full license |
| --- | --- | --- | --- |
| Medeo Sans, Mono and Pixel | DNF and the Geist and Inter project authors | Optional bundled variable fonts via medeo-font | [OFL 1.1](licenses/medeo-OFL-1.1.txt), also `dist/fonts/medeo-LICENSE.txt` |
| Lucide and Feather-derived icons | Lucide Icons and Contributors; Cole Bemis | Bundled library icons and catalogue gallery | [ISC and MIT](licenses/lucide-ISC-MIT.txt), also `dist/lucide-LICENSE.txt` |
| Arc Library | Elia Kuratli | Adapted component and interaction references | [MIT](licenses/arc-library-MIT.txt); mapping in [source inventory](docs/third-party.md#arc-adaptations) |
| React / React DOM | Meta Platforms, Inc. and affiliates | Library peer dependencies; compiled catalogue runtime | [React MIT](licenses/react-MIT.txt), [React DOM MIT](licenses/react-dom-MIT.txt) |

Keep full notices with redistributions. Font software remains under OFL 1.1; Sloy UI's MIT license does not replace it. Installed versions and development dependencies are recorded in `package-lock.json`.

## Reference credits

Visual references include Capacities by Capacities Labs; Sloy UI is not affiliated with or endorsed by them.

[beUI](https://beui.dev/) informed CodeBlock composition, BottomSheet, FileTree, PreviewRail, selection and navigation. Existing implementation records describe local React/CSS implementations without importing beUI source, Shiki or Motion. This credits a design/composition reference and does not assert a license to beUI assets or source.

[shadcn/ui Resizable](https://ui.shadcn.com/docs/components/resizable), [shadcn.io Scroll Fade](https://www.shadcn.io/components/visual-effects/scroll-fade) and [Kobra Toast](https://kobra.systems/components/toast) are interaction/API references. Their registry components and resizing/animation dependencies are not installed. shadcn/ui's MIT license must not be assumed to cover unrelated registries, shadcn.io or Kobra. Future source imports require verified licenses and notices.

## Markdown editor

Quiet.md by s1dashu (MIT, revision `e53b14237f13c0c374dae7478412c3e0319204de`) provided the block interaction reference. Sloy UI implements these interactions in React. See [the upstream editor](https://github.com/s1dashu/quiet-md/tree/e53b14237f13c0c374dae7478412c3e0319204de/src/editor) and `licenses/quiet-md-MIT.txt`. Contextual block handles and their menus also follow the [editor overlay source at 52afb284](https://github.com/s1dashu/quiet-md/blob/52afb284d7132dba1a1efb2944a456aaed9d44f3/src/editor/overlays.rs).

Temml converts LaTeX to browser MathML. Its complete license and bundled notices are in `licenses/temml-MIT.txt`. [Temml](https://github.com/ronkok/Temml)
