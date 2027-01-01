import './SavedServicesPanel.css';
import React from 'react';
import { FaBookmark } from 'react-icons/fa';
import { DockPanelBody, DockPanelHeader } from '../../shared/DockPanelPrimitives';

export interface SavedServiceItem {
  id: string;
  image: string;
  alt: string;
  category: string;
  title: string;
  objectPosition?: string;
}

interface SavedServicesPanelProps {
  items: SavedServiceItem[];
  onSelect: (item: SavedServiceItem) => void;
}

const SavedServicesPanel: React.FC<SavedServicesPanelProps> = ({ items, onSelect }) => (
  <section className="simatu-library-panel simatu-saved-panel" aria-label="Saved Services">
    <DockPanelHeader icon={<FaBookmark />} title="Saved Services" />
    <DockPanelBody className="simatu-saved-body">
      {items.length ? <div className="simatu-library-list">{items.slice(0, 8).map((item) => (
        <button type="button" key={item.id} className="simatu-library-item" onClick={() => onSelect(item)}>
          <img src={item.image} alt="" loading="lazy" />
          <span>{item.title}</span>
        </button>
      ))}</div> : <p className="simatu-library-empty">Services you save will appear here.</p>}
    </DockPanelBody>
  </section>
);

export default SavedServicesPanel;
