import './ProviderProfilePage.css';
import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FaArrowLeft, FaCalendarCheck, FaClock, FaBriefcase, FaStar, FaUser } from 'react-icons/fa';
import { INITIAL_CONVERSATIONS } from '../../../systems/homepage/discover/dock/panels/provider-chats/provider-chat.fixtures';

export default function ProviderProfilePage() {
  const { providerId = '' } = useParams<{ providerId: string }>();
  const navigate = useNavigate();
  const provider = INITIAL_CONVERSATIONS.find((item) => item.id === providerId);

  if (!provider) {
    return (
      <main className="provider-profile-page">
        <header className="provider-profile-header">
          <button type="button" className="provider-profile-back" onClick={() => navigate('/')} aria-label="Back to Moodboard"><FaArrowLeft aria-hidden="true" /></button>
          <h1>Provider profile</h1>
        </header>
        <section className="provider-profile-empty">
          <FaUser aria-hidden="true" />
          <h2>Profile unavailable</h2>
          <p>This provider profile could not be found.</p>
          <button type="button" onClick={() => navigate('/')}>Back to Moodboard</button>
        </section>
      </main>
    );
  }

  const initials = provider.provider.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]?.toLocaleUpperCase() || '').join('');

  return (
    <main className="provider-profile-page">
      <header className="provider-profile-header">
        <button type="button" className="provider-profile-back" onClick={() => navigate('/')} aria-label="Back to Moodboard"><FaArrowLeft aria-hidden="true" /></button>
        <h1>Provider profile</h1>
        <button type="button" className="provider-profile-bookings" onClick={() => navigate('/activity/bookings')}><FaCalendarCheck aria-hidden="true" /> View bookings</button>
      </header>

      <div className="provider-profile-content">
        <section className="provider-profile-identity" aria-labelledby="provider-profile-name">
          <span className="provider-profile-avatar" aria-hidden="true">
            {initials}
            {provider.avatar && <img src={provider.avatar} alt="" />}
          </span>
          <div className="provider-profile-identity-copy">
            <h2 id="provider-profile-name">{provider.provider}</h2>
            <p>Service provider</p>
            <span className="provider-profile-status">Profile information pending</span>
          </div>
        </section>

        <section className="provider-profile-section" aria-labelledby="provider-about-heading">
          <div className="provider-profile-section-heading"><FaUser aria-hidden="true" /><h2 id="provider-about-heading">About</h2></div>
          <p className="provider-profile-unavailable">Provider introduction and business details will appear here when profile information is connected.</p>
        </section>

        <section className="provider-profile-section" aria-labelledby="provider-services-heading">
          <div className="provider-profile-section-heading"><FaBriefcase aria-hidden="true" /><h2 id="provider-services-heading">Services</h2></div>
          <p className="provider-profile-unavailable">This provider’s services and pricing are not available in this preview yet.</p>
        </section>

        <section className="provider-profile-section" aria-labelledby="provider-availability-heading">
          <div className="provider-profile-section-heading"><FaClock aria-hidden="true" /><h2 id="provider-availability-heading">Availability</h2></div>
          <p className="provider-profile-unavailable">Availability will appear here when provider scheduling is connected.</p>
        </section>

        <section className="provider-profile-section" aria-labelledby="provider-reviews-heading">
          <div className="provider-profile-section-heading"><FaStar aria-hidden="true" /><h2 id="provider-reviews-heading">Reviews</h2></div>
          <p className="provider-profile-unavailable">Reviews will be available after verified service completion. No ratings are displayed until then.</p>
        </section>
      </div>
    </main>
  );
}
