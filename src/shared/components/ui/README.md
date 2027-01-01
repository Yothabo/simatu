# Shared UI primitives

Each component in this directory is workspace-neutral and owns a paired stylesheet.

- `Button/`: action control and interaction states.
- `Card/`: neutral content container.
- `Badge/`: status and classification display.
- `FormField/`: form label, hint and validation message.
- `TextInput/`, `SelectInput/`, `TextArea/`: native form controls.

Components use `--simatu-ui-*` semantic CSS variables with safe defaults. A workspace can define those variables at its own root without importing another workspace's theme.

Do not add business-aware controls here. For example, a provider approval button belongs to Admin, a booking action belongs to the client/provider workflow, and a Moodboard tile belongs to the homepage discovery system.
