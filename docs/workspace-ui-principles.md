# Workspace UI principles

Apply these rules to every current and future workspace page.

## Content and hierarchy

- Use one page title. The active section is already visible in navigation, so do not repeat it as an eyebrow or subtitle.
- Remove generic taglines, introductions, and helper paragraphs. Let the title, card heading, controls, and data establish the task.
- Keep visible secondary copy only when it changes a decision, identifies reporting context, explains a status, or gives the next action for an empty, loading, error, blocked, or destructive state.
- Present persistent context as a field, table column, status, or metric instead of prose. Keep form labels and accessible names even when their visible text is unnecessary.
- Prefer short, specific action labels. Keep limitations visible when hiding them could mislead users about data, calculations, or external submissions.

## Layout and implementation

- Place pages inside the shared `.workspace-main` and `.page-content` containers. Use the shared page spacing tokens and `.reporting-card` treatment instead of adding page-specific outer margins.
- Keep one clear heading per card, align actions with that heading, and keep filters directly above the results they affect.
- Use existing controls, statuses, empty states, table patterns, and spacing tokens before creating new variants.
- Build page navigation and role access from the shared page configuration. A page must have a meaningful loading, empty, error, and permission state where that state can occur.
- Keep screen reader labels, keyboard access, focus states, and text equivalents for status and chart information when reducing visible copy.
