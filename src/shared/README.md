# Shared components

This folder contains presentation primitives that can be used by more than one workspace without importing workspace business rules or workspace-specific design tokens.

## Public component API

Import reusable controls from `src/shared/components` or the `src/shared` barrel:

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

Each UI primitive owns its implementation and stylesheet in a same-named folder under `ui/`.

## Ownership rules

- Shared primitives must not import client, provider, admin, Moodboard or dock feature code.
- Shared primitives must not depend on Admin tokens or Admin-specific visual identity.
- Workspace-specific controls remain in their owning workspace. The `AdminButton`, `AdminInput`, `AdminCard` and related components are **Admin design-system components**, not shared primitives.
- The Admin design system currently has a legacy source location at `src/design-system`. Its public workspace-facing entrypoint is `src/workspaces/admin/design-system`; implementation migration is tracked separately.
- Shared components provide low-level building blocks. They do not own booking, discovery, pricing, provider eligibility, payment or permission rules.
