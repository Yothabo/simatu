import './ProviderProfileToolbar.css';
import React from 'react';
import { FaArrowLeft, FaCalendarCheck, FaShareAlt } from 'react-icons/fa';

interface ProviderProfileToolbarProps {
  onBack: () => void;
  onBookings: () => void;
  onShare: () => void;
}

export default function ProviderProfileToolbar({ onBack, onBookings, onShare }: ProviderProfileToolbarProps) {
  return (
    <div className="provider-profile-toolbar" aria-label="Provider profile actions">
      <button type="button" className="provider-profile-toolbar__back" aria-label="Back to conversations" onClick={onBack}>
        <FaArrowLeft aria-hidden="true" />
      </button>
      <div className="provider-profile-toolbar__actions">
        <button type="button" aria-label="View bookings" onClick={onBookings}><FaCalendarCheck aria-hidden="true" /></button>
        <button type="button" aria-label="Share provider profile" onClick={onShare}><FaShareAlt aria-hidden="true" /></button>
      </div>
    </div>
  );
}
