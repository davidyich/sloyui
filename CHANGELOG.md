# Changelog

## 0.20.6 — 2026-12-27

- Resize DataTable columns by pointer or keyboard, with bounds, cancellation, reset and consumer-owned width overrides.
- Align RichTextEditor and MarkdownEditorV2 with adjacent text using the optional inline layout. Keep block actions in the leading gutter.
- Keep cascading menus inside the viewport when the page uses CSS zoom.
- Compose a usage overview from existing controls with a period selector, a breakdown and explicit loading, error, empty and over-limit states.

## 0.20.5 — 2026-12-24

- Let catalogue administrators select an element or a region, choose a project and submit a private comment. Retry an unconfirmed submission without changing its request ID.

## 0.20.4 — 2026-11-26

- Open editor block action menus to the right of their handles, with viewport-aware placement and scrolling.

## 0.20.3 — 2026-11-05

- Show one block handle beside the first line under the pointer. The optional type glyph and drag dots share one button. Empty paragraphs offer a plus that inserts a chosen block in place.
- Put type conversion and block-specific commands directly in the handle menu. Anchor tall menus within the viewport and keep the active handle with its menu.

## 0.20.2 — 2026-11-05

- Space editor menu rows and submenu levels, match inner highlights to their panels and show text and background colors in the same palette. Group paragraph alignment and indentation into one panel.
- Keep the note title first when reordering. Show an optional colored block-type glyph beside the drag grip. Center the Playground preview and let the Markdown source field grow to fit its text.

## 0.20.1 — 2026-11-05

- Add optional Markdown document covers, a reading view, heading navigation, and find and replace across text, columns and table cells.
- Highlight code while typing, choose code wrapping and line numbers, edit captions from the code header, and pick a callout emoji. Drag column dividers to adjust proportions. New images use their intrinsic size within the column and a pointer resize can be undone in one step. Escape and ArrowLeft close one pointer-open submenu at a time.

## 0.20.0 — 2026-11-05

- Edit Markdown documents with native block commands, rich selections, images, attachments, tables, columns, LaTeX, page actions, reminders and countdowns. Standard Markdown remains portable. Sloy block metadata preserves richer settings on reopen.
- Open nested commands from the grip or context click. The reusable CascadingMenu follows pointer movement between levels and supports keyboard and touch. The block style label is opt-in.

## 0.19.17 — 2026-11-05

- Synchronize ParameterSlider values, fill and native range when changing from continuous movement to a numeric step; Playground snaps its value when the movement mode or step changes.

## 0.19.16 — 2026-11-05

- Keep text/icon parameter value controls transparent in hover, pressed and focus states, including after CSS transitions settle; the whole inspector row owns the paint.
- Translate the continuous-movement option and document its ParameterSlider API.

## 0.19.15 — 2026-11-05

- Remove a late catalogue header background override so Dark Dimmed navigation actions retain their lighter local control fill.

## 0.19.14 — 2026-11-05

- Administration uses comfortable container-aware spacing, external multiline labels, a bounded kit-history scroller and a separate administrator-session block.
- Catalogue header actions inherit Workspace; neutral fills remain consistent in Dimmed. Sidebar rows collapse with their complete spacing footprint and support interrupted/reduced motion.
- Runtime hover/pressed reactions, structural dividers and ParameterSlider fill strength follow local Invert polarity. SidebarPanel inherits its surface by default; RadioGroup, ColorPicker and chart backing paints preserve local context.
- ParameterSlider supports `step="any"` for continuous movement; optional discrete marks are centered with the grip. Playground choice/text/color rows share one hover surface, and the Light/Dark choice example belongs to Select.

## 0.19.13 — 2026-10-31

- Keep the navigation/main separator visible against both adjacent surfaces with a single Borders-aware semantic stroke.
- Animate the right component sidebar when opening and closing, preserving focus, rapid reversal and reduced-motion behavior.

## 0.19.12 — 2026-10-31

- Group Colors and themes and Surfaces and borders under Foundations; keep Palette Lab separate.
- Localize documentation navigation and reuse shared smooth hover, selection and keyboard behavior.
- Correct Light/Dimmed Workspace to the existing neutral ramp step matching the verified Codex desktop fallback; preserve semantic surface roles.
- Show semantic boundaries between painted catalogue surfaces and Glass/Invert examples whenever Borders is enabled, independently of scheme.

## 0.19.11 — 2026-10-31

- Use Workspace for Palette Lab navigation and inspector panels while the central canvas keeps Content; preserve semantic controls, scheme and border behavior.
- Consolidate the latest Palette Lab loading/environment fixes and catalogue appearance simplification into the main release.

## 0.19.10 — 2026-10-31

- Replace the additional appearance menu with direct scheme and focus controls; remove Square/Smooth options and move owner publication to site administration.

## 0.19.9 — 2026-10-31

- Remove radius settings from Palette Lab desktop and mobile environment controls; use the standard radius even for older saved preferences.
- Make decorative cards, sample wrappers and swatch boundaries follow the global Borders setting in both themes while preserving inspection, selection and keyboard focus.
- Include the complete 0.19.7 integration and 0.19.8 loading-placeholder geometry. Tracked in [#65](https://github.com/davidyich/sloyui/issues/65).

## 0.19.8 — 2026-10-31

- Match Palette Lab loading placeholders to actual sample geometry so overview rows remain stationary while colors arrive.

## 0.19.7 — 2026-10-31

- Complete the final Palette Lab integration: invalidate all-color exports when project membership changes, restore up to twelve completed views within the existing context budget, and show loading status only before the first result.

## 0.19.6 — 2026-10-31

- Consolidate the latest 0.18.17–0.19.5 development changes into one release, with aligned package, catalogue history and generated exports.
- Palette Lab keeps samples visible during edits, applies ordered worker results live, restores cached views and reuses exact calculations for export.
- Include OTPInput for verification codes and the ToastStack anchoring, spacing, focus and timer fixes with their typed playgrounds and consumer guidance.
- Preserve quiet neutral/accent borders, compact collapsed navigation, radius-aware inspection frames and independent keyboard focus.
- Guard Develop deployments against older or equal versions while preserving the reviewed production publication flow.

## 0.19.5 — 2026-10-31

- Keep Palette Lab samples mounted during parameter edits, paint ordered intermediate worker results live, and restore completed views without a blank loading frame.

## 0.19.4 — 2026-10-31

- Palette Lab Roles and Specimens share a quiet 1 px inset hover frame that follows each sample radius without tinting static sample paint or shifting layout.
- Consolidate inspection rules and retain a distinct 2 px keyboard focus frame. Tracked in [#62](https://github.com/davidyich/sloyui/issues/62).

## 0.19.3 — 2026-10-31

- Restore quiet decorative border rendering: neutral 55%, soft accents 25%, including final v4 alias rebinding and nested Borders overrides.
- Compact adjacent collapsed catalogue groups while retaining section spacing after expanded content.
- Preserve the combined Palette Lab, ToastStack and OTPInput delivery. Tracked in [#61](https://github.com/davidyich/sloyui/issues/61).

## 0.19.2 — 2026-10-31

- Develop deployments reject older or equal versions under the release lock before changing active code, data or services.
- Combine Palette Lab calculation and inline settings improvements with the delivered ToastStack and OTPInput updates, preserving both parallel Develop releases.

## 0.19.1 · 2026-10-31

- Repair ToastStack edge anchoring, hover across gaps, natural-height updates and pending-to-complete timers. Escape collapses the stack with keyboard focus preserved.
- Add independent `peek`, `gap` and optional `corner` controls with typed Playground examples; reuse the stack for catalogue feedback without dropping queued notices.
- Toast actions sit beside the message and wrap on small screens; `icon={false}` removes the empty icon track and rounded shells reserve optical clearance. Tracked in [#55](https://github.com/davidyich/sloyui/issues/55).

## 0.19.0 · 2026-10-30

- Add OTPInput for numeric verification codes: a controlled string, one semantic native input and responsive digit slots.
- Preserve leading zeroes, paste/autofill, native selection/editing, form submission, refs and accessible labels/errors without runtime dependencies.
- Add the canonical catalogue page, playground and component instructions; tracked in [#42](https://github.com/davidyich/sloyui/issues/42).

## 0.18.18 — 2026-10-31

- Palette Lab avoids invisible context solving, reuses export calculations and sends worker deltas; exact solver optimizations preserve generated colors and export bytes.
- Temporarily hide unfinished Edits and recover saved tab preferences without changing authored anchors or project data.
- Desktop environment settings expand in the existing dock, including Custom backgrounds; narrow canvases use a bottom sheet instead of a desktop settings sidebar.

## 0.18.17 — 2026-10-31

- Palette Lab side panels establish Shell while the canvas establishes Content; shared-edge boundaries follow Borders without adding a resize gutter.
- The language action replaces the routine Saved footer label. Color hover uses a quiet rounded frame, while selection and keyboard focus retain their own indicators and exact sample paint.

## 0.18.16 — 2026-10-30

- Colors and themes is the single entry for color roles, palettes and a simplified token browser; legacy token links remain valid. Catalogue previews default to Content.
- The default Yellow ramp and soft fills are cleaner. Saved custom palettes retain their exact authored values.
- Palette Lab calculates visible contexts progressively in a Worker and caches semantic results. Neutral belongs to Colors, remains editable and cannot be removed. Its global settings use a compact revealable dock.
- English and Russian foundation/editor interface text follows the chosen locale. Original owner-authored guidance remains available in its source language.
- Resizable panels and ContentLayout reuse one boundary handle with no layout gutter; catalogue inspectors and Palette Lab use the same affordance.

## 0.18.15 · 2026-10-30

- Complete optical clearance for comments, file previews, BottomSheet, SidebarPanel, framed Kanban and editor menus.
- Preserve nested CodeBlock insets inside the editor and full-bleed CardStack corner inheritance.
- Derive legacy comment-action and compact CommandPalette geometry from their actual visible controls and shell insets.

## 0.18.14 · 2026-10-30

- Keep one consistent gap before the collapsed dock toggle; reveal spacing and height remain stable, including Square mode.

## 0.18.13 · 2026-10-30

- Keep the expanding appearance dock at one height with equal compact clearance on every side.
- Increase optical content clearance around large rounded corners, including playground headings, card families, code and overlays.
- Align announcement shell/tag/action capsules and fill gaps in smooth-corner inheritance across current components.

## 0.18.12 · 2026-10-30

- Restore moving selection highlights when a modal releases inert content, without requiring the selected value to change.
- Use one visibility marker for shared selection and hover layers, including unchanged geometry.

## 0.18.11 · 2026-10-30

- Add Yellow as an independent accent across runtime, native exports, Palette Lab and editor swatches; preserve Orange.
- Keep nested segmented, tab and action corners concentric and add optional native smooth corners with live portal inheritance.
- Fix selected SegmentedControl and Tabs paint on local Invert surfaces.
- Use a compact expanding appearance toolbar, two main radius choices and secondary focus settings; keep mobile appearance in its sheet.
- Contain icon-parameter hover and keep compact playground fields centered at sensible widths.

## 0.18.10 · 2026-10-27

- Playground parameters share the same row height in desktop and mobile layouts. Multiline values open in a nearby editor.

## 0.18.9 · 2026-10-27

- Softened secondary accent outlines while preserving border and focus controls.
- Added an independent, inherited focus-outline toggle, enabled by default and preserved by floating overlays.
- Fixed the playground color parameter and centered compact field previews.

## 0.18.8 · 2026-10-27

- Playground numeric fields support Figma-style label and Alt-drag scrubbing, variable drag speed, Shift + arrow keys and Escape cancellation.
- Removed arbitrary inspector limits for sizing and range boundaries; numerical preview values use their configured limits.

## 0.18.7 · 2026-10-27

- Playground numeric parameters use compact exact fields with label scrubbing. NumberField preserves incomplete edits until blur.
- ParameterSlider supports optional step marks for ranges with up to 21 positions.

## 0.18.6 · 2026-10-27

- Align component playground settings with Palette Lab using filled numeric sliders, compact parameter rows and switches.
- Reduce excessive unselected Checkbox and Radio outline contrast with a surface-aware accessible role.

## 0.18.5 · 2026-10-27

- Use Medeo Sans for headings and group duplicate font roles into two family specimens.
- Soften enabled decorative web borders while preserving structural edges and keyboard focus.

## 0.18.4 · 2026-10-27

- Use Medeo Sans for the interface and Medeo Mono for monospace and code roles.
- Bundle optional self-hosted variable fonts with upright and italic styles; keep Medeo Pixel as an archived display face.

## 0.18.3 · 2026-10-23

- Default Primary content is white in Light local polarity and black in Dark. Normal/Active fills adapt together; Invert follows its local polarity.
- Orange uses a warmer, more saturated authored seed within the white-text constraint. The same shared ramp supplies every role.
- Joint contrast-based black/white selection remains an explicit generator policy; manual foreground modes and per-hue semantic routes are preserved.

## 0.18.2 · 2026-10-23

- Automatic Primary text chooses exact black or white per hue from both actual Normal/Active fills, preserving the requested lightness whenever possible.
- Orange no longer darkens to brown to accommodate a predetermined white foreground. Explicit foreground overrides and soft fill recipes remain unchanged.
- Native Surface exposes existing per-hue Primary content pairs; guides and sample bindings follow the matching hue while controls inherit Accent.

## 0.18.1 · 2026-10-23

- Secondary uses quieter composited tint targets, with upper prominence bounds in addition to minimum visibility checks.
- Joint alpha fitting retains readable text, hue identity and gentle Normal/Active states without the previous dense Light appearance anchor.
- Figma guidance compares Primary, Secondary and Tertiary across all six accents.

## 0.18.0 · 2026-10-23

- Shared alpha recipes fit neutral layers and six accent families jointly across declared surface backings, including Invert and protected Glass.
- Whole-percent alpha and joint Normal/Active selection preserve composited text contrast, state distinction and color presence; project backgrounds regenerate from exact RGB.
- Native export selects the smaller routing graph without changing public variable paths, independent modes or integer geometry.
- Figma color guidance explains shared paints, neutral nesting, state replacement and explicit Custom regeneration.

## 0.17.1 · 2026-10-23

- Light secondary fills use a stronger chroma target while retaining surface-specific luminance, six accents and verified text contrast.
- Figma Borders defaults to On and toggles inherited 0.5 px boundaries across controls, cards and overlays.
- Figma controls use focus through semantic fill changes, readable disabled pairs and the filled Palette Lab ParameterSlider.
- Native selections, overlays and editable Sloy Today/Library compositions extend the library; the color guide exposes neutral and stable black/white roles first.

## 0.17.0 — 2026-10-23

- Consolidated the latest catalogue, Palette Lab and native Figma controls work into one source tree.
- Restricted the default design system to neutral plus blue, green, orange, red, pink and purple. Legacy color names resolve to these families.
- Rebuilt the Figma V2 export around referenced RGBA colors, whole-number geometry and independent Theme, Surface and Accent modes.
- Documented Invert within Light, explicit custom-background generation, token pairs and component composition.


## 0.16.5 · 2026-10-22

- Zero tint selects exact black/white for Primary text; explicit tint and custom samples remain supported.
- Figma Surface keeps hues in flat semantic groups, with neutral colors first. Two shared Primary text roles replace 21 picker entries while compatibility aliases retain existing bindings.
- Designer guides describe the two foreground behaviors and the flat picker paths.

## 0.16.4 · 2026-10-22

- Palette Lab keeps one selected-color reset in the inspector footer and confirms reset of all colors from the left panel. Both support Undo.
- Sidebar and inspector share compact field insets and consistent card radii. Fill adaptation retains its switch and optional border on hover; color rows use one hover surface including their close action.
- Settings use clearer group names and trailing down/up chevrons. Accordion exposes `chevronPosition`, including its playground and documentation.

## 0.16.3 · 2026-10-22

- Glass preserves chroma while maintaining shared luminance and transparency.

## 0.16.2 · 2026-10-22

- ParameterSlider uses a quieter fill in Light with a distinct, gentle hover. Dark fill and single-row geometry remain unchanged.
- Palette Lab places its theme toggle at the far right of the floating environment controls on desktop and mobile.

## 0.16.1 · 2026-10-22

- Recommended fills adapt their luminance to the actual backing and preserve visible Normal/Active differences. Text contrast and fill/state separation are checked independently.
- Figma v2 uses the shared opaque palette and role-first groups with hue, state and internal context in the variable name. Existing specimen bindings are preserved.

## 0.16.0 · 2026-10-22

- Palette contains one theme-independent ramp per hue, with 41 steps by default. Semantic roles select existing pigments and numeric opacity; role-specific and theme-specific RGB groups are removed.
- Palette Lab shows one editable ramp per color. Saved projects migrate to v5 with a permanent neutral palette, theme bases and per-surface overrides while preserving prior authored points for recovery.
- Text contrast is measured after alpha composition on every supported backing. Surface colors select existing neutral steps rather than adding reference colors.
- Recommended Secondary/Tertiary select exact ramp steps and numeric alpha for shared final luminance on opaque surfaces and neutral layers of the same polarity. Glass uses both protected underlays with a 0.03 absolute luminance budget; diagnostics expose unreachable targets and state limits.
- Light/Dark neutral bases and individual surface overrides persist as ramp positions. Custom backgrounds select the nearest neutral step without adding raw palette colors. Confirmed recommendation resets preserve accent hue, seed, identity and step count.
- Manual edits use a whole-width step mosaic with the selected color editor below, inline original/draft swatches and explicit apply/cancel actions. The outer inspector is hidden while editing points.

## 0.15.6 · 2026-10-22

- Palette Lab keeps surface cards static; only accent samples react and copy their values without changing tabs. Context warnings open as anchored annotations.
- The environment island floats over the full scroll viewport with edge fades and measured clearance. Theme changes through one icon; color deletion stays in the sidebar.
- Accordion hover affects its header only. Disclosure chevrons morph rather than rotate. Tooltip adds `maxWidth` (288 px by default), wraps long content and replaces separate parameter help buttons.
- ParameterSlider keeps a shorter grip visible across labels and follows the global border setting, together with Slider2D. Resizable handles no longer add full-length dividers. Button line height preserves glyph descenders.

## 0.15.5 · 2026-10-22

- Palette contains only opaque colors. Nine unused legacy alpha variants are removed; semantic color and opacity aliases retain their exact resolved values. Generation and verification reject new alpha palette entries.
- Floating island highlights distinguish pointer hover from keyboard focus and preserve ownership while select menus open and close.

## 0.15.4 · 2026-10-21

- Secondary accents use surface-specific emphasis: softer on opaque contexts, with balanced hue strength after composition on Dark Glass. Canonical tokens and Palette Lab share the same solver.
- FloatingActionBar restores smooth hover movement across filled and ghost controls. Static control fills, the moving layer and foreground content keep separate paint planes, preserving adjacent backgrounds and rounded corners.
- ParameterSlider retains a single full-height filled row; its short semantic-gray grip stays at the boundary and responds gently to hover and drag.
- Icon-only buttons expose compact action tooltips automatically. Explicit tooltips take precedence; native button geometry, refs and disabled semantics remain intact.
- Palette hints separate pigment, background, resulting color and content roles into small swatch rows. Hover borders are subtle and follow each cell's real corners; redundant copy instructions are removed.
- The Materials view follows the selected surface, using static blur only for Glass. Contrast settings are two aligned footer rows and remain usable in mobile drawers.

## 0.15.3 · 2026-10-21

- Shared hover and selection highlights keep their corner geometry while moving between differently sized items, account for transformed containers and settle cleanly after interrupted transitions. Selecting a segment clears its former hover paint.
- Filled controls in action islands keep their own backgrounds and local hover transitions; the shared moving layer remains for transparent actions, navigation and choices.
- Glass examples in the catalogue and Palette Lab separate their static blur/protective fill from interactive content, avoiding repaint conflicts without changing opacity or color generation.

## 0.15.2 · 2026-10-21

- Restored ParameterSlider's original compact filled row, with its label and value inside the full-height fill. The optional thin grip follows the fill boundary without introducing a separate track or a second row.
- Pointer hover and drag preserve the unfilled background; only the filled portion changes subtly.

## 0.15.1 · 2026-10-21

- Palette Lab uses one Light/Dark theme and a catalogue-style environment island below the canvas. Sidebar footers retain contrast rules and quick actions.
- Overview cards remove duplicated labels, show a compact heading count and react through individual Active swatches. Palette cells expose their own contextual HEX/HSL/OKLCH tooltip and copy action.
- Secondary/Tertiary generation adapts to the actual backing, including Custom polarity and Invert, with bounded perceptual state changes.
- ParameterSlider grips follow the fill boundary in a separate track zone without crossing label/value text. Tooltip corners stay at 8 px with 12 px content clearance; square mode remains square.
- Slider and resizer grips are thin and use adaptive gray. Pointer interaction changes only the filled track, with no whole-row repaint or extra dark divider.
- Shared radii, segmented insets and narrow-screen environment controls follow the kit defaults.

## 0.15.0 · 2026-10-21

- Palette Lab keeps navigation pinned above its scrolling color list and global settings at the bottom. Resizable panels and mobile drawers preserve the editing workspace.
- Each accent has its own vividness and Dark chroma multiplier, with Dark defaulting to 90%. The canonical token graph and runtime use the same thematic ramps.
- Palette steps accept exact HEX/HSL edits as normalized authored anchors. Optional OKLab interpolation, individual anchor reset and full reset preserve the mathematical source; project and graph exports retain edits and modification metadata. Unreachable contrast remains visible.
- Standard and Dimmed now select complete reference surface contexts, including Shell, in both themes. Inverted remains a compatibility name for Dimmed.
- ParameterSlider, Slider2D and parameter Select share semantic hover, radius-aware keyboard focus and matching geometry at equal heights. Slider2D keeps exact lower fields optional. Transforming panels reuse shared motion and reduced-motion behavior.
- Updated component histories and canonical consumer instructions. This release targets Develop for review.

## 0.14.2 · 2026-10-21

- Mobile catalogue navigation now occupies a single reserved row; appearance settings open in a separate drawer.
- Overview filters share a row and thumbnails use a compact height. Mobile navigation and settings retain 44 px targets, with 16 px editable field text.
- Component history opens in a scrollable mobile drawer instead of splitting the short viewport; desktop history remains beside the document.

## 0.14.1 · 2026-10-21

- Fixed numeric inputs in the Palette Lab mobile inspector to retain 16 px text.
- Compact slider values now follow their configured precision; invalid color names explicitly state the 40-character limit.
- Completed browser verification of collection/detail navigation, complete ramps, Invert, copy/focus behavior, resizable panels and responsive drawers.

## 0.14.0 · 2026-10-21

- Palette Lab now separates whole-project overview, palette, surface and material pages from color detail tabs. Only a color detail opens its inspector; panel widths and view settings persist.
- Integrated all 20 accent families with three hue-preserving 25-step ramps, brighter default soft fills, per-hue on-primary content and numeric opacity aliases. Existing primitive names and legacy hue names remain compatible.
- Added Invert and Glass surface contexts. Invert provides the opposite polarity without nesting another theme; Glass combines a protected translucent backing with context-aware content. The existing Dark Inverted scheme remains independent.
- Added ParameterSlider and Slider2D, including optional value/unit/icon/handle, configurable axes, exact fields and keyboard interactions. Select supports a single-row parameter appearance; resizers have line and grip appearances.
- Updated the catalogue, playground controls, component histories and consumer instructions. This release targets Develop for review.

## 0.13.5 · 2026-10-11

- Restored the exterior Shell background; navigation stays Workspace and the document stays Content. Removed a later CSS rule that repainted Shell as Workspace.
- Matched nested menu and action-group corners through their real insets and structural borders. Tabs and segmented controls subtract the same inset from the outer radius. Square mode remains square.

## 0.13.4 · 2026-10-11

- Fixed the catalogue document to Content on every route. Global Surface changes only explicit previews; instructions, release history and API tables keep the document context.

## 0.13.3 · 2026-10-11

- Raised Dark Overlay secondary fills above both the region and its local block using existing Palette steps. Footer controls now inherit Overlay together with its painted background. Nested secondary actions reuse the tested hover/pressed pair without extra alpha brightening.
- SegmentedControl preserves the full control height inside its shell; padding and border no longer collapse the selected and hover layers to text height.
- Updated the Sloy favicon from the supplied artwork, including the Develop blueprint variant and the standalone token explorer.

## 0.13.2 · 2026-10-10

- Reduced Figma Palette from 1,485 to 426 colors: the original 417 opaque colors plus nine explicit alpha values. Contextual roles select existing steps; secondary states and neutral text levels remain distinct. Updated native Figma bindings, the guide, web graph and interactive explorer.

- Instructions and kit history keep a fixed Workspace canvas. The global Surface picker now changes only the document region and individual release cards, including their nested controls and content.
- Follow-up to GitHub issue #16; this release targets Develop.

## 0.13.1 · 2026-10-10

- PopupSelect search is opt-in, with inline or separate field styling; plain lists keep keyboard selection and typeahead. Popup group captions are quieter, and CommandPalette defaults to a compact search header with aligned result insets.
- Fixed competing pointer/focus highlights in shared navigation, segmented controls and action groups. ToastStack uses measured geometry, interruptible reflow and an integrated count instead of a detached chevron. FileTree guides end at the correct child; Breadcrumbs supports accessible collapsed ancestors.
- Rounded control corners now scale with visible size and remain distinct from explicit pill/circle shapes. Square catalogue headers and docks have no inter-action gaps.
- Unified component IDs and versions into one history action. Docs remain open above collapsible navigation. Instructions use paired guidance tables, history cards have real spacing, cards inherit the global surface and announcements use Overlay.
- Rebuilt Typography and the interactive geometry specimen. Main and Develop have distinct S favicons; Develop uses a blueprint grid. The full accent matrix renders one selected surface at a time, and a page error boundary preserves catalogue navigation.
- Tracked in GitHub issues #14–#17; this release targets Develop.

## 0.13.0 · 2026-10-10

- Applied the authoritative Figma v4 graph to web tokens. Theme exposes surface/bg, surface/block, primary/secondary fills, content, border and stable roles. Shell, Workspace, Content and Overlay select context; former surface names remain compatible.
- Kept Density, Radius, Borders, theme, accent and surface scheme independent, including nested overrides and portals. Density separates adaptive spacing and control geometry from fixed typography, icons, spacing and touch targets.
- Cards now retain their host surface and use its block fill. Fixed narrow DatePicker ranges, inside-label field geometry, preview radius None and settings overflow. Focus accepts the 90 canonical v4 roles and 20 legacy aliases.
- Added the interactive token graph, four-surface examples, stable color comparisons, geometry guides and 90 individual component instructions with specific Do / Do not blocks. Owner edits retain revision protection and persist across deployments.
- This release targets Develop. Main-site publication remains a separate owner action.

## 0.12.1 · 2026-10-09

- Added PopupSelect: a compact trigger with search and single-choice options inside an independent-width floating popup, with keyboard navigation, contextual portals and native form backing. Focus token selection shows only a dot and chevron; Surface, Accent, Density and Radius share the component.
- Made both Playground settings panels resizable with a keyboard-accessible separator. Field grids and the Focus group wrap within the selected width and stack on narrow screens.
- Added an isolated /develop catalogue and data store. Deployments target Develop by default. Owners can review the exact release and confirm atomic publication of its code and data; guests cannot publish. Publication rejects stale confirmations and backs up/restores production on failed health checks. Main-site settings link to Develop.

## 0.12.0 · 2026-10-09

- Added an independent Density collection with explicit Default/Compact spacing and control-size aliases between immutable Primitives and Semantic/Components. Runtime data-density and live portals inherit the nearest mode; typography and minimum touch targets remain unchanged.
- Added square 0 px corners with independent Borders, edge-attached catalogue settings, zero action gaps, larger content insets and full-row/cell hover. Default corners remain 8 px.
- Increased navigation header/footer clearance and action gaps at maximum 16 px. Filter/collapse actions now share correctly inset hover corners. FloatingActionBar keeps the same padding for all positive radii.
- Replaced mobile catalogue navigation with a bottom edge sheet, two snap points and a scrolling tree above its footer. Foundation dimensions reflect the selected density.

## 0.11.4 · 2026-10-09

- Catalogue announcement dismissal lasts only for the current page load. Reloading shows an enabled announcement again, including for visitors with an older stored dismissal.
- Replaced fractional radius contexts with whole-pixel bases: Small 4 px, Medium 8 px and Maximum 16 px. Foundation sources own context factors; generated runtime tokens and Figma exports use integer corner lengths. Derived component corners round down after all arithmetic, including fractional border subtraction.
- Rebuilt the radius picker as one row per option, with a name on the left and pixel value on the right; its closed trigger shows only the value. SelectOption.meta and triggerLabel expose the same composition to consumers and Playground.
- Made IconBox radius depend on its explicit size in every xs–xl variant; preserved explicit circles and pills.


## 0.11.3 · 2026-10-09

- Restored smooth CommandPalette result highlighting for pointer and keyboard navigation with one active-option layer. Hover no longer scrolls the list under the pointer; keyboard reveal, filtering, reduced motion and explicit touch activation remain supported.

- Restored the moving secondary hover fill in CodeBlock tabs, including compact unified headers. Playground supports arbitrary option labels/counts and command/stack/platform examples. Direct actions precede Copy; the multi-action menu follows Copy.

- Kept catalogue page content stable across theme changes, removed redundant Tag accent routing in the full color matrix and aligned compact search/close control heights. Build-time release validation rejects duplicate versions and invalid component/kit links.

- Preserved explicit corner-radius modes on the page root; the default applies only when the root has no radius context.

## 0.11.2 · 2026-10-09

- Unified CodeBlock density and header insets across all variants, aligned plain labels with code, and used secondary accent hover/pressed colors for header controls. The single wrap action is a tooltip icon button; additional actions use a menu. Playground supports editing source and individual stack commands directly in the preview.

## 0.11.1 · 2026-10-09

- Repaired production lazy-module imports that loaded a second React runtime and crashed icon-bearing catalogue pages; deployment now checks the reachable module graph.

- Styled instruction-language markers with the code font, the compact 10 px Counter size and caption color.

- Fixed TreeView hover layering over the selected row, including catalogue sidebar navigation; row content and keyboard focus stay above both highlights.

- Corrected global accent-picker checkmarks to white for every color in Light. Published plain instruction-language markers without a background or outline.

- Added CodeBlock unified headers and stack/command tabs with exact active-source copying, keyboard navigation and surface-aware secondary accents. Unified headers and command tabs use compact spacing; pointer hover has no extra moving layer, and keyboard focus stays inside tab bounds. Existing frame variants remain available.

## 0.11.0 · 2026-10-09

- Added component release histories linked to kit versions, a compact content-side history/instructions panel, owner release editing and revision-safe production document editing backed by SQLite.
- Moved catalogue notices to top-center with black/white contrast. ToastStack has an optional compact count hint and always hides scrollbar indicators while preserving scrolling.
- Added semantic focus color tokens and half-pixel widths to field playgrounds; the default focus offset is zero.
- Stopped closed overlay context observers and exit timers, reused active subscriptions and coalesced position updates. ScrollArea now shades edges with small surface gradients without per-scroll style reads.
- Deferred expensive color matrices and palettes until near the viewport, isolated their state and loaded catalogue pages/playgrounds on demand.
- Added a radius Select showing the current base radius (4.8, 8 or 14 px), an Inset page backdrop and border-controlled shell dividers. Aligned nested action corners and made compact search omit its visible heading.
- Updated installation commands to the current downloadable package hosted on sloyui.com.

- Added the plain Tag variant and applied it to instruction-language markers, keeping RU, EN and RU/EN visible without a background or outline.

- Replaced arithmetic surface routing with exact CSS fallback selection, inherited fixed hue roles at accent-only nodes and avoided catalogue navigation/static-page rerenders when changing global appearance.
- Added instruction language tags and hid editing actions from guests. Aligned administrator fields with inside labels, grouped Announcement Bar visibility with its editor and placed sign-out below all settings.

- Added an owner-only announcement editor with bracket highlights, a live preview, editable button label/link and revision-safe persistence across releases.

- Restored the direct surface select, moved the theme action to the dock's right edge and added an animated, dark-only surface inversion button beside it. Moved the administrator settings action next to the language switch on the footer's left side.

- Rebuilt the catalogue shell from Figma: compact sidebar actions, central blurred search, scroll fades, pinned footer and preview dock. Announcement actions use kit controls and inherit global context, with a raised announcement surface and consistent nested corners.
- Added five-second logo hold for Devos OIDC login, an owner admin mode, persistent component status menus and a global Announcement Bar switch. The catalogue API is deployed separately from the dependency-free component package.

- Added independent Standard/Inverted surface schemes with live portal inheritance and a persistent catalogue control; Inverted swaps Dark Inset/Panel pairs. Added a distinct content/tertiary role, bringing the public color API to 35 roles.

- Separated raw Palette and Primitives, reduced the public color API to 34 roles, introduced Page/Inset/Panel/Overlay and grouped Components aliases, and generated explicit CSS/Figma contracts while preserving all secondary colors and legacy runtime surface names. Existing Figma libraries require a controlled variable-ID migration; this change generates exports only.

## 0.10.0 · 2026-10-08

- Added a versioned ZIP of all Figma JSON at the bottom of Colors and synchronized the live Figma graph.
- Corrected fractional-border alignment and equal visible gaps in segmented controls.

- Softened dark secondary accents while keeping solid actions, light themes and surface-specific contrast intact.
- Aligned segmented controls, made tabs follow global corners and removed moving hover from line tabs.
- Simplified preview labels and page headings; component IDs now sit in the upper-right corner.
- Added semantic token previews, wrapping in both palette layouts and a horizontal four-surface comparison.
- Separated interface and prose typography; instruction selection uses soft accents and file selection stays neutral.
- Applied token-based scroll fades to the catalogue content while keeping floating controls outside the mask.
- Published a focused Sloy UI source tree with installable artifacts, public APIs and complete third-party licenses.

## 0.9.0 · 2026-10-08

- Introduced 417 authored palette colors, independent theme and surface contexts, and accessible semantic roles.
- Provided a bilingual component catalogue, editable agent instructions, API references and installation guidance.
