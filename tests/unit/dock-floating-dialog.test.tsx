import React, { useRef, useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import FloatingDialog from '../../src/systems/homepage/discover/dock/shared/FloatingDialog';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('shared anchored floating dialog', () => {
  const dialog = read('src/systems/homepage/discover/dock/shared/FloatingDialog.tsx');
  const dialogCss = read('src/systems/homepage/discover/dock/shared/FloatingDialog.css');
  const moreMenu = read('src/systems/homepage/discover/dock/panels/more/MoreMenu.tsx');
  const composer = read('src/systems/homepage/discover/dock/composer/ChatComposer.tsx');
  const navigation = read('src/systems/homepage/discover/dock/DockNavigation.tsx');

  it('positions the shared dialog from its opening control and tracks viewport changes', () => {
    expect(dialog).toContain('anchor.getBoundingClientRect()');
    expect(dialog).toContain('window.addEventListener(\'resize\', updatePosition)');
    expect(dialog).toContain('window.addEventListener(\'scroll\', updatePosition, true)');
    expect(dialog).toContain('anchorRect.left + anchorRect.width / 2');
    expect(dialogCss).toContain('position:fixed');
  });

  it('uses the same shared dialog for More and attachment actions', () => {
    expect(moreMenu).toContain('<FloatingDialog');
    expect(moreMenu).toContain('anchorRef={anchorRef}');
    expect(composer).toContain('<FloatingDialog');
    expect(composer).toContain('anchorRef={attachmentButtonRef}');
    expect(composer).toContain('<div className="simatu-chat-attachment-slot">');
    expect(composer).toContain('<FloatingDialog open={chatAttachmentOpen}');
    expect(composer).not.toContain('attachmentAreaVisible && <FloatingDialog');
    expect(composer).not.toContain('composerVisible && <FloatingDialog');
  });

  it('connects each dialog to its own trigger button', () => {
    expect(navigation).toContain('ref={moreButtonRef}');
    expect(composer).toContain('ref={attachmentButtonRef}');
    expect(dialog).toContain('document.addEventListener(\'pointerdown\', handlePointerDown)');
    expect(dialog).toContain('anchorRef.current?.contains(target)');
    expect(dialog).toContain('panelRef.current?.contains(target)');
  });

  it('keeps the shared surface styling in one component stylesheet', () => {
    expect(dialogCss).toContain('border-radius:20px');
    expect(dialogCss).toContain('background:var(--hp-color-surface)');
    expect(dialogCss).toContain('box-shadow:0 16px 42px rgba(0,0,0,.32)');
  });

  it('rotates the attachment plus into a close icon while the dialog is open', () => {
    const composerCss = read('src/systems/homepage/discover/dock/composer/ChatComposer.css');
    expect(composerCss).toContain(".simatu-attachment-toggle[aria-expanded='true'] svg{opacity:1;transform:rotate(45deg)}");
    expect(composer).toContain("aria-expanded={chatAttachmentOpen}");
    expect(composer).toContain("onClick={onAttachmentToggle}");
  });

  it('closes attachments through an explicit close action without a competing outside-click toggle', () => {
    const dock = read('src/systems/homepage/discover/dock/Dock.tsx');
    const interactions = read('src/systems/homepage/discover/dock/hooks/useDockInteractions.ts');
    expect(composer).toContain('onClose={onAttachmentClose}');
    expect(dock).toContain('onAttachmentClose={() => setChatAttachmentOpen(false)}');
    expect(interactions).not.toContain("dockPanel !== 'attachments'");
  });

  it('clamps floating panels to the visible viewport and tracks mobile viewport changes', () => {
    expect(dialog).toContain('window.visualViewport');
    expect(dialog).toContain('viewport?.offsetTop');
    expect(dialog).toContain('viewport?.offsetLeft');
    expect(dialog).toContain('panel.style.maxHeight = `${maxHeight}px`');
    expect(dialog).toContain('viewport?.addEventListener(\'resize\', updatePosition)');
    expect(dialog).toContain('viewport?.addEventListener(\'scroll\', updatePosition)');
    expect(dialogCss).toContain('z-index:var(--dock-layer-floating)');
    const dockTokens = read('src/systems/homepage/discover/dock/shared/dock.tokens.css');
    expect(dockTokens).toContain('--dock-layer-floating: 10000;');
    expect(dialogCss).toContain('overscroll-behavior:contain');
  });

  it('bounds long composer messages instead of allowing the dock to grow indefinitely', () => {
    const sizing = read('src/systems/homepage/discover/dock/hooks/useDockInputSizing.ts');
    expect(sizing).toContain('Math.min(120, visibleHeight * 0.22)');
    expect(sizing).toContain('input.style.overflowY = contentHeight > maxHeight ? \'auto\' : \'hidden\'');
    expect(sizing).toContain('viewport?.addEventListener(\'resize\', resizeInput)');
  });

  it('lets the trigger close its own open dialog without the floating layer intercepting the click', () => {
    function Harness() {
      const [open, setOpen] = useState(true);
      const anchorRef = useRef<HTMLButtonElement>(null);
      return <>
        <button ref={anchorRef} type="button" onClick={() => setOpen((value) => !value)}>Toggle dialog</button>
        <FloatingDialog open={open} anchorRef={anchorRef} onClose={() => setOpen(false)} ariaLabel="Test dialog">
          <button type="button">Dialog action</button>
        </FloatingDialog>
      </>;
    }

    render(<Harness />);
    expect(screen.getByRole('dialog', { name: 'Test dialog' })).toBeInTheDocument();
    const trigger = screen.getByRole('button', { name: 'Toggle dialog' });
    fireEvent.pointerDown(trigger);
    fireEvent.click(trigger);
    expect(screen.queryByRole('dialog', { name: 'Test dialog' })).not.toBeInTheDocument();
  });

  it('closes on outside pointerdown but does not close for interactions inside the dialog', () => {
    function Harness() {
      const [open, setOpen] = useState(true);
      const anchorRef = useRef<HTMLButtonElement>(null);
      return <>
        <button ref={anchorRef} type="button">Dialog trigger</button>
        <FloatingDialog open={open} anchorRef={anchorRef} onClose={() => setOpen(false)} ariaLabel="Test dialog">
          <button type="button">Dialog action</button>
        </FloatingDialog>
        <button type="button">Outside action</button>
      </>;
    }

    const view = render(<Harness />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Dialog action' }));
    expect(screen.getByRole('dialog', { name: 'Test dialog' })).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside action' }));
    expect(screen.queryByRole('dialog', { name: 'Test dialog' })).not.toBeInTheDocument();
    view.unmount();
  });

  it('closes on Escape', () => {
    function Harness() {
      const [open, setOpen] = useState(true);
      const anchorRef = useRef<HTMLButtonElement>(null);
      return <>
        <button ref={anchorRef} type="button">Dialog trigger</button>
        <FloatingDialog open={open} anchorRef={anchorRef} onClose={() => setOpen(false)} ariaLabel="Test dialog">
          <span>Dialog content</span>
        </FloatingDialog>
      </>;
    }

    render(<Harness />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Test dialog' })).not.toBeInTheDocument();
  });

  it('renders the send control only when the text area contains non-whitespace text', () => {
    expect(composer).toContain("{description.trim().length > 0 && <button type=\"button\" className=\"simatu-dock-action simatu-send\"");
    expect(composer).toContain("description.trim().length > 0 ? 'is-composing has-send-action' : ''");
    const composerCss = read('src/systems/homepage/discover/dock/composer/ChatComposer.css');
    expect(composerCss).toContain('.simatu-chat-composer-shell{position:relative;display:grid;grid-template-columns:38px minmax(0,1fr);');
    expect(composerCss).toContain('.simatu-chat-composer-shell.has-send-action{grid-template-columns:38px minmax(0,1fr) 36px}');
    expect(composerCss).toContain('.simatu-chat-composer-shell.has-send-action{grid-template-columns:34px minmax(0,1fr) 34px}');
    expect(composerCss).not.toContain('.simatu-send:disabled');
  });

  it('uses the centralized muted and active icon colors across dock controls', () => {
    const tokens = read('src/systems/homepage/discover/dock/shared/dock.tokens.css');
    const navigation = read('src/systems/homepage/discover/dock/DockNavigation.css');
    const composerCss = read('src/systems/homepage/discover/dock/composer/ChatComposer.css');
    const moreCss = read('src/systems/homepage/discover/dock/panels/more/MoreMenu.css');
    const calendarCss = read('src/systems/homepage/discover/dock/panels/calendar/CalendarPanel.css');
    const primitives = read('src/systems/homepage/discover/dock/shared/DockPanelPrimitives.css');
    expect(tokens).toContain('--dock-icon-muted: var(--hp-color-text-muted)');
    expect(tokens).toContain('--dock-icon-active: #fff');
    expect(tokens).toContain('--dock-icon-muted-opacity: .42');
    expect(navigation).toContain('opacity:var(--dock-icon-muted-opacity)');
    expect(navigation).toContain('opacity:1');
    expect(navigation).toContain('.simatu-nav-button>svg,.simatu-nav-button>.simatu-thinking-stars');
    expect(navigation).toContain('.simatu-nav-button>.simatu-thinking-stars svg{opacity:1}');
    expect(navigation).toContain('.simatu-nav-button:active>.simatu-thinking-stars');
    expect(moreCss).toContain('opacity:var(--dock-icon-muted-opacity)');
    expect(calendarCss).toContain('opacity:var(--dock-icon-muted-opacity)');
    expect(composerCss).toContain('.simatu-attachment-toggle svg{opacity:var(--dock-icon-muted-opacity)');
    expect(navigation).toContain('color:var(--dock-icon-muted)');
    expect(navigation).toContain('[aria-current=\'page\']');
    expect(navigation).toContain('color:var(--dock-icon-active)');
    expect(composerCss).toContain('color:var(--dock-icon-muted)');
    expect(composerCss).toContain('color:var(--dock-icon-active)');
    expect(moreCss).toContain('.simatu-more-link:focus-visible svg,.simatu-more-link:active svg{color:var(--dock-icon-active);opacity:1}');
    expect(calendarCss).toContain('color:var(--dock-icon-muted)');
    expect(primitives).toContain('color:var(--dock-icon-muted)');
  });

  it('keeps Explore inactive by default and restores its random-category action', () => {
    const navigation = read('src/systems/homepage/discover/dock/DockNavigation.tsx');
    const moodboard = read('src/systems/homepage/discover/moodboard/KineticMoodboard.tsx');
    expect(navigation).toContain('aria-label={category ? "Moodboard" : "Explore"}');
    expect(navigation).toContain('aria-current={category && !dockPanel');
    expect(moodboard).toContain('if (!homepageBoardTilesFallback.length) return;');
    expect(moodboard).toContain('Math.floor(Math.random() * homepageBoardTilesFallback.length)');
    expect(moodboard).toContain('openDiscovery(randomItem)');
    expect(moodboard).toContain('onExploreRandomly={exploreRandomly}');
  });

  it('applies muted opacity once to Smart Chat navigation icon, matching other dock icons', () => {
    const navigationCss = read('src/systems/homepage/discover/dock/DockNavigation.css');
    expect(navigationCss).toContain('.simatu-nav-button>svg,.simatu-nav-button>.simatu-thinking-stars{font-size:17px;opacity:var(--dock-icon-muted-opacity)');
    expect(navigationCss).toContain('.simatu-nav-button>.simatu-thinking-stars svg{opacity:1}');
    expect(navigationCss).not.toContain('.simatu-nav-button svg,.simatu-nav-button .simatu-thinking-stars{');
  });
});
