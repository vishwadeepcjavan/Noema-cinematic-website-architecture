import React from 'react';
import { createRoot } from 'react-dom/client';
import FoodPreview from './FoodPreview.jsx';
import './preview.css';

const params = new URLSearchParams(window.location.search);
const isEmbed = params.has('embed');
const wantsPhone = params.get('device') === 'phone';

function PhoneShell() {
  const inner = new URLSearchParams(window.location.search);
  inner.set('embed', '1');
  inner.delete('device');
  const src = `${window.location.pathname}?${inner.toString()}`;

  return (
    <div className="device-lab">
      <div className="device-lab__frame">
        <iframe
          className="device-lab__screen"
          title="Mobile QA preview at 390 by 844 CSS pixels"
          src={src}
          width="390"
          height="844"
        />
      </div>
      <p className="device-lab__caption">Mobile QA · 390 × 844 CSS px</p>
    </div>
  );
}

createRoot(document.getElementById('preview-root')).render(
  <React.StrictMode>
    {wantsPhone && !isEmbed ? (
      <PhoneShell />
    ) : (
      <div className={`preview-app${isEmbed ? ' preview-app--embed' : ''}`}>
        <FoodPreview />
      </div>
    )}
  </React.StrictMode>,
);
