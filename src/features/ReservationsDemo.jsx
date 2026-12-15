import React, { useEffect } from 'react';
import './ReservationsDemo.css';

export const ReservationsDemo = () => {
  useEffect(() => {
    document.title = 'Reserve a Table (Demo) | Noema';
  }, []);

  return (
    <main className="reservation-demo">
      <div className="reservation-demo-inner">
        <a className="reservation-demo-back" href="/">← Back to Noema</a>
        <p className="reservation-demo-eyebrow">NOEMA GREEK GASTROBAR · DEMO</p>
        <h1 className="reservation-demo-title">Reserve a Table</h1>
        <p className="reservation-demo-lead">
          This is a fictional demo reservation page for concept presentation only.
          No real reservations are collected and no booking service is connected.
        </p>

        <div className="reservation-demo-card" aria-label="Demo reservation details">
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
              <span className="reservation-demo-label">Contact (Demo)</span>
              <p className="reservation-demo-value">
                <a className="reservation-demo-link" href="tel:+13125550147">+1 (312) 555-0147</a><br />
                <a className="reservation-demo-link" href="mailto:hello@noema-demo.example">hello@noema-demo.example</a>
              </p>
            </div>
          </div>

          <div className="reservation-demo-form" aria-hidden="true">
            <div className="reservation-demo-form-row">
              <div className="reservation-demo-input">
                <span className="reservation-demo-label">Name</span>
                <div className="reservation-demo-fake-input">Demo only</div>
              </div>
              <div className="reservation-demo-input">
                <span className="reservation-demo-label">Guests</span>
                <div className="reservation-demo-fake-input">Demo only</div>
              </div>
            </div>
            <div className="reservation-demo-form-row">
              <div className="reservation-demo-input">
                <span className="reservation-demo-label">Date</span>
                <div className="reservation-demo-fake-input">Demo only</div>
              </div>
              <div className="reservation-demo-input">
                <span className="reservation-demo-label">Time</span>
                <div className="reservation-demo-fake-input">Demo only</div>
              </div>
            </div>
            <button type="button" className="button-primary reservation-demo-submit" disabled>
              Demo Only — No Booking
            </button>
          </div>
        </div>

        <p className="reservation-demo-footnote">
          Fictional demo details for concept presentation. For a real project, this route would connect to a confirmed reservation provider.
        </p>
      </div>
    </main>
  );
};
