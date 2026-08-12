import React, { useState } from 'react';
import { Calendar, Volume2, Download, ExternalLink, Trash2 } from 'lucide-react';
import { buildGoogleCalendarLink, buildIcsDataUri } from '../utils/calendar';
import { speakText } from '../utils/speech';

export default function NoticeCard({ notice, onDelete }) {
  const [speaking, setSpeaking] = useState(false);

  const calLink = buildGoogleCalendarLink(notice);
  const icsHref = buildIcsDataUri(notice);

  const handleSpeech = () => {
    const textToRead = notice.descriptionHi || notice.description;
    setSpeaking(true);
    speakText(textToRead, 'hi-IN', () => setSpeaking(true), () => setSpeaking(false));
  };

  return (
    <div className="notice-card">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <h3>{notice.title}</h3>
        {onDelete && (
          <button 
            type="button" 
            onClick={() => onDelete(notice.id)} 
            style={{ border: 'none', background: 'none', color: '#991B1B', cursor: 'pointer', opacity: 0.6 }}
            title="Delete Notice"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>

      <div className="notice-meta">
        <span>Class {notice.className}{notice.section ? `-${notice.section}` : ''}</span>
        <span>•</span>
        <span>{new Date(notice.createdAt).toLocaleString()}</span>
      </div>

      <div className="notice-desc">{notice.description}</div>

      {notice.descriptionHi && (
        <div className="notice-desc-hi" lang="hi">
          {notice.descriptionHi}
        </div>
      )}

      {notice.voiceNote && (
        <div className="voice-note-container">
          <span className="voice-note-label">🎙️ Voice Note Attached</span>
          <audio controls src={notice.voiceNote} />
        </div>
      )}

      <div className="notice-actions">
        {calLink && (
          <a className="link-cal" href={calLink} target="_blank" rel="noreferrer">
            <Calendar size={13} /> Add to Google Calendar
          </a>
        )}

        {icsHref && (
          <a className="link-ics" href={icsHref} download={`notice-${notice.id}.ics`}>
            <Download size={13} /> Download .ics
          </a>
        )}

        <button 
          type="button" 
          className={`btn-hindi ${speaking ? 'speaking' : ''}`}
          onClick={handleSpeech}
        >
          <Volume2 size={13} /> {speaking ? 'Speaking...' : '🔊 सुनिए (Read in Hindi)'}
        </button>
      </div>
    </div>
  );
}
