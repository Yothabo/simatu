import './MoreMenu.css';
import React from 'react';
import FloatingDialog from '../../shared/FloatingDialog';
import { useNavigate } from 'react-router-dom';
import { FaBookmark, FaUser, FaCog, FaShieldAlt, FaQuestionCircle, FaComments } from 'react-icons/fa';

interface MoreMenuProps {
  open: boolean;
  onClose: () => void;
  anchorRef: { current: HTMLElement | null };
}

const MoreMenu: React.FC<MoreMenuProps> = ({ open, onClose, anchorRef }) => {
  const navigate = useNavigate();
  if (!open) return null;
  const go = (path: string) => {
    onClose();
    navigate(path);
  };
  return (
    <FloatingDialog open={open} anchorRef={anchorRef} onClose={onClose} className="simatu-more-menu" ariaLabel="More navigation" width={360}>
      <nav aria-label="More navigation">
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
    </FloatingDialog>
  );
};

export default MoreMenu;
