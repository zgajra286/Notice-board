import React from 'react';
import { Layers } from 'lucide-react';

export default function Header() {
  return (
    <header className="board-header">
      <div className="header-container">
        <div className="eyebrow">
          <Layers size={14} /> SAAVI SCHOOL PLATFORM
        </div>
        <h1>Class Notice Board & Guardian Hub</h1>
        <p>
          Broadcast announcements, voice notes, and event dates directly to parents & guardians with multilingual speech and calendar integration.
        </p>
      </div>
    </header>
  );
}
