import React, { useEffect } from 'react';
import './ReservationsDemo.css';

const OPENTABLE_URL = 'https://www.opentable.com/r/noema-chicago';

export const ReservationsDemo = () => {
  useEffect(() => {
    document.title = 'Reserve a Table | Noema';
  }, []);

  return (
    <main className="reservation-demo">
      <div className="reservation-demo-inner">
        <a className="reservation-demo-back" href="/">← Back to Noema</a>
        <p className="reservation-demo-eyebrow">NOEMA GREEK GASTROBAR · CHICAGO</p>
        <h1 className="reservation-demo-title">Reserve a Table</h1>
        <p className="reservation-demo-lead">
          Join us for an evening shaped by Aegean flavor, warm hospitality, and the spirit of gathering.
          Reserve your table through OpenTable.
        </p>

        <div className="reservation-demo-card" aria-label="Reservation details">
          <div className="reservation-demo-grid">
            <div className="reservation-demo-field">
              <span className="reservation-demo-label">Restaurant</span>
              <p className="reservation-demo-value">Noema Greek Gastrobar</p>
            </div>
            <div className="reservation-demo-field">
              <span className="reservation-demo-label">Address</span>
              <p className="reservation-demo-value">
                125 W Kinzie Street<br />Chicago, IL 60654
              </p>
            </div>
            <div className="reservation-demo-field">
              <span className="reservation-demo-label">Hours</span>
              <p className="reservation-demo-value">
                Mon–Thu: 4 PM–10 PM<br />
                Fri–Sat: 4 PM–11 PM<br />
                Sunday: 12 PM–9 PM
              </p>
            </div>
            <div className="reservation-demo-field">
              <span className="reservation-demo-label">Contact</span>
              <p className="reservation-demo-value">
                <a className="reservation-demo-link" href="tel:+13125550147">+1 (312) 555-0147</a><br />
                <a className="reservation-demo-link" href="mailto:hello@noema-demo.example">hello@noema-demo.example</a>
              </p>
            </div>
          </div>

          <div className="reservation-demo-cta">
            <p className="reservation-demo-cta-label">Reservations</p>
            <p className="reservation-demo-cta-text">
              For the best availability, reserve your table directly through OpenTable.
            </p>
            <a
              className="button-primary reservation-demo-cta-button"
              href={OPENTABLE_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Reserve Your Table
            </a>
            <p className="reservation-demo-secure-note">
              Reservations are completed securely through OpenTable.
            </p>
          </div>
        </div>

        <p className="reservation-demo-footnote">
          Personal portfolio concept project. Not an official NOEMA website or partnership.
        </p>
      </div>
    </main>
  );
};
