# Shared components

This folder contains workspace-neutral primitives that consume the central Simatu design system.

Import reusable controls from `src/shared/components`:

```tsx
import { Badge, Button, Card, FormField, Modal, SelectInput, TextArea, TextInput } from '@/shared';
```

| Component | Responsibility |
|---|---|
| `Button` | Accessible action button with primary, secondary, ghost and danger variants |
| `TextInput` | Native text and numeric input primitive |
| `SelectInput` | Native select primitive |
| `TextArea` | Multiline text input primitive |
| `FormField` | Label, hint and validation-message wrapper |
| `Card` | Neutral content surface |
| `Badge` | Status and classification label |
| `Modal` | Generic modal shell |
| `ConfirmModal` | Generic confirmation interaction |
| `SharedImage` | Shared responsive image rendering |

Each UI primitive owns its implementation and stylesheet in a same-named folder under `ui/`. Visual values resolve from the central `--simatu-*` semantic token API.

## Ownership rules

- Shared primitives must not import client, provider, admin, Moodboard or dock feature code.
- Shared primitives consume central tokens and must not define workspace-specific themes.
- Workspace-specific behavior stays in its owning workspace. A provider approval action is not a generic button abstraction; it composes the shared Button.
- Admin-specific components remain Admin-owned but must consume central design tokens. They are not a second design system.
- Shared components do not own booking, discovery, pricing, provider eligibility, payment or permission rules.
