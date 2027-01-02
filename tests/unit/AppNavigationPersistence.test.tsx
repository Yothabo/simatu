import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { usePageNavigation } from '../../src/shared/hooks/usePageNavigation';

function OriginPage() {
  const { openPage } = usePageNavigation('/');
  return <main><h1>Origin page</h1><button type="button" onClick={() => openPage('/detail')}>Open detail</button></main>;
}

function DetailPage() {
  const { goBack } = usePageNavigation('/');
  return <main><h1>Detail page</h1><button type="button" onClick={goBack}>Close detail</button></main>;
}

function HomePage() {
  return <main><h1>Moodboard home</h1></main>;
}

describe('origin-preserving page navigation', () => {
  it('returns to the exact route that opened a page', () => {
    render(
      <MemoryRouter initialEntries={['/origin']}>
        <Routes>
          <Route path="/origin" element={<OriginPage />} />
          <Route path="/detail" element={<DetailPage />} />
          <Route path="/" element={<HomePage />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open detail' }));
    expect(screen.getByRole('heading', { name: 'Detail page' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close detail' }));
    expect(screen.getByRole('heading', { name: 'Origin page' })).toBeInTheDocument();
  });

  it('uses the Moodboard fallback for a directly opened page without an origin', () => {
    render(
      <MemoryRouter initialEntries={['/detail']}>
        <Routes>
          <Route path="/detail" element={<DetailPage />} />
          <Route path="/" element={<HomePage />} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close detail' }));
    expect(screen.getByRole('heading', { name: 'Moodboard home' })).toBeInTheDocument();
  });
});
