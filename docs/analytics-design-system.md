# Tula Carbon design system 2.0

The active workspace follows TC-BRD-002 v1.0 and the supplied Enterprise Product Design System 2.0 guidelines. The six-dot logo uses the existing production asset. The approved tagline is “Balance the books.”

## Brand and tokens

| Family | Usage |
| --- | --- |
| Brand | Orange `#FF5A00` for the heading rule and identity. Purple `#6A00FF` for links, actions, selection and focus. Ink `#2A0038` for headings and figures. Pale lavender `#D6B4FF` is reserved for dark grounds. |
| Surfaces and borders | White canvas, `#F7F5FA` contextual surfaces, `#EDEAF2` hairlines and `#99859F` control boundaries. |
| Text | Ink for primary content, `#664770` for supporting copy, and `#775C80` for metadata and chart labels. The control border token is reserved for non-text use. |
| Data | Fossil `#9C4318`, biogenic `#5F9130`, captured `#0F93A8`, renewable `#4759D6`. Aggregate and time comparison series use neutral ink. Scope 1 uses `#2A0038`, Scope 2 uses `#775C80`, and Scope 3 uses `#B5A4BB`. Scope legends use direct labels, and timeline stacks add a pattern to Scope 3. The footprint uses a `#502E5C` line and 8% area fill, a `#2A0038` point and `#EDEAF2` gridlines. |
| Status | Success `#286B35`, warning `#805300`, error `#A4262C`, info `#315D93`. Pair the color with a visible label and indicator. For project status, use `#775C80` in progress, `#286B35` completed, `#805300` in review and `#99859F` on hold. |
| Typography | Self-hosted IBM Plex Sans 400–700 and IBM Plex Mono 400/500. Use Mono for identifiers. Tabular numerals apply globally. Body is 15px, controls 14px, metadata 13px, axes 14px desktop and 13px mobile. |
| Layout | 56px desktop and 16px mobile margins, 44px vertical rhythm and table rows, 11px controls and 18px contextual panels. Shadows are reserved for floating elements. |

The active tokens and shared styles are in `src/workspace.css`. Capsule Pal uses its separately approved lavender glass palette inside the avatar renderer. Earlier demo components and their stylesheet remain in the repository as legacy source.

## Components and states

| Component | Variants and behavior |
| --- | --- |
| Button and ActionLink | Primary solid purple, secondary outlined and tertiary text. Use a button for actions and a link for navigation. Primary hover uses `#5900D6` and pressed uses `#4800B0`. Hover surfaces use `#F7F5FA`, selected surfaces use `#F3EEF9`, and visible focus uses the shared purple ring. A disabled button blocks input. A busy button also exposes a loading label and spinner. |
| InputField and SelectField | Native controls with visible labels, hover borders, keyboard focus, and disabled states. InputField supports read-only and valid or invalid feedback. When validation fails, pair the icon and border with an associated message. Validation rules belong to the calling feature. |
| Status | Success, warning, error and info tones with a dot and visible text. Use the tone that reflects genuine state. |
| Navigation | Two-level navigation. `aria-current` identifies the current page or section. Hover, pressed and focus states share the token system. |
| Loading | The record routes show a polite loading message with a decorative skeleton while their code loads. The skeleton and spinner are static under reduced motion. |
| Charts | Keyboard-focusable marks, a visible unit, sufficient text contrast and a semantic data table. An aggregate series uses neutral marks when the inventory lacks an origin split. |

## Motion

CSS tokens define 120ms fast feedback, 150ms hover and standard interactions, 240ms panel motion and 320ms chart transitions. Motion for React honors the operating system preference. Essential figures, navigation and validation appear immediately.

## Reference fidelity for UI testing

When a design reference is supplied for this UI test workspace, match its colors, spacing, typography, layout and visual encodings. Use clearly labeled illustrative fixtures where the reference requires values unavailable in the inventory. Keep those fixtures separate from inventory calculations and exports.
