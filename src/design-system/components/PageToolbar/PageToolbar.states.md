# PageToolbar states

- **Default:** back control is always present; action group is omitted when there are no actions.
- **Action pressed:** `aria-pressed` reflects the optional action state supplied by the owning feature.
- **Hover/active:** pointer feedback is subtle; active press scales the control slightly.
- **Keyboard:** controls are native buttons and expose a visible focus outline.
- **Reduced motion:** interaction transitions should remain non-essential; the component does not own navigation or action state.
- **Accessibility:** every control requires a meaningful accessible label. The containing group is labelled “Page actions”.
