import './MoreMenu.css';
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { FaBookmark, FaUser, FaCog, FaShieldAlt, FaQuestionCircle, FaComments } from 'react-icons/fa';

interface MoreMenuProps {
  open: boolean;
  onClose: () => void;
}

const MoreMenu: React.FC<MoreMenuProps> = ({ open, onClose }) => {
  const navigate = useNavigate();
  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open, onClose]);
  if (!open) return null;
  const go = (path: string) => {
    onClose();
    navigate(path);
  };
  return createPortal(
    <>
      <button type="button" className="simatu-more-backdrop" aria-label="Close More menu" onClick={onClose} />
      <nav className="simatu-more-menu" aria-label="More navigation">
        <section className="simatu-more-section">
          <h2>Your Services</h2>
          <button type="button" className="simatu-more-link" onClick={() => go('/saved')}><FaBookmark aria-hidden="true" />Saved Services</button>
        </section>
        <section className="simatu-more-section">
          <h2>Your Account</h2>
          <button type="button" className="simatu-more-link" onClick={() => go('/profile')}><FaUser aria-hidden="true" />My Profile</button>
          <button type="button" className="simatu-more-link" onClick={() => go('/settings')}><FaCog aria-hidden="true" />Settings</button>
        </section>
        <section className="simatu-more-section">
          <h2>Safety</h2>
          <button type="button" className="simatu-more-link" onClick={() => go('/safety-services')}><FaShieldAlt aria-hidden="true" />Safety Services</button>
        </section>
        <section className="simatu-more-section">
          <h2>Support</h2>
          <button type="button" className="simatu-more-link" onClick={() => go('/help')}><FaQuestionCircle aria-hidden="true" />Help &amp; Support</button>
          <button type="button" className="simatu-more-link" onClick={() => go('/contact')}><FaComments aria-hidden="true" />Contact Simatu</button>
        </section>
      </nav>
    </>,
    document.body
  );
};

export default MoreMenu;
