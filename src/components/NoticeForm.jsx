import React, { useState } from 'react';
import VoiceRecorder from './VoiceRecorder';
import { Send, AlertCircle, CheckCircle2 } from 'lucide-react';
import { isSupabaseConfigured } from '../services/supabaseClient';

export default function NoticeForm({ availableClasses, onSubmitNotice }) {
  const [selectedClass, setSelectedClass] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionHi, setDescriptionHi] = useState('');
  const [location, setLocation] = useState('');
  const [eventStart, setEventStart] = useState('');
  const [eventEnd, setEventEnd] = useState('');
  const [recordedVoiceBlob, setRecordedVoiceBlob] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedClass) return alert('Please select a target class.');
    if (!title || !description) return alert('Title and English description are required.');

    const [className, section] = selectedClass.split('|');

    setSubmitting(true);
    setStatusMsg(null);

    try {
      await onSubmitNotice({
        className,
        section,
        title,
        description,
        descriptionHi,
        location,
        eventStart,
        eventEnd
      }, recordedVoiceBlob);

      setStatusMsg({
        type: 'success',
        text: `Notice posted successfully for Class ${className}-${section}!`
      });

      // Clear form
      setTitle('');
      setDescription('');
      setDescriptionHi('');
      setLocation('');
      setEventStart('');
      setEventEnd('');
      setRecordedVoiceBlob(null);
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: 'Failed to post notice: ' + err.message
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pin-card">
      <h2>📌 Post New Notice / Announcement</h2>

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Target Class Roster *</label>
          <select 
            value={selectedClass} 
            onChange={(e) => setSelectedClass(e.target.value)}
            required
          >
            <option value="">-- Select Class & Section --</option>
            {availableClasses.map((c) => (
              <option key={`${c.className}|${c.section}`} value={`${c.className}|${c.section}`}>
                Class {c.className}-{c.section} ({c.count} students)
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>Notice Title *</label>
          <input 
            type="text" 
            placeholder="e.g. Science Exhibition & Parent Teacher Meeting" 
            value={title} 
            onChange={(e) => setTitle(e.target.value)} 
            required 
          />
        </div>

        <div className="form-group">
          <label>Description (English) *</label>
          <textarea 
            rows="3" 
            placeholder="Detailed announcement information..." 
            value={description} 
            onChange={(e) => setDescription(e.target.value)} 
            required 
          />
        </div>

        <div className="form-group">
          <label>Description (Hindi Translation - Optional)</label>
          <textarea 
            rows="2" 
            placeholder="हिंदी विवरण यहाँ लिखें..." 
            value={descriptionHi} 
            onChange={(e) => setDescriptionHi(e.target.value)} 
          />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Event Start (Optional)</label>
            <input 
              type="datetime-local" 
              value={eventStart} 
              onChange={(e) => setEventStart(e.target.value)} 
            />
          </div>
          <div className="form-group">
            <label>Event End (Optional)</label>
            <input 
              type="datetime-local" 
              value={eventEnd} 
              onChange={(e) => setEventEnd(e.target.value)} 
            />
          </div>
        </div>

        <div className="form-group">
          <label>Event Location (Optional)</label>
          <input 
            type="text" 
            placeholder="e.g. School Auditorium Hall" 
            value={location} 
            onChange={(e) => setLocation(e.target.value)} 
          />
        </div>

        <VoiceRecorder 
          recordedBlob={recordedVoiceBlob} 
          setRecordedBlob={setRecordedVoiceBlob} 
        />

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          <Send size={14} /> {submitting ? 'Posting Notice...' : 'Publish Notice'}
        </button>
      </form>

      {statusMsg && (
        <div className={`status-msg ${statusMsg.type === 'success' ? 'status-good' : 'status-note'}`}>
          {statusMsg.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          {statusMsg.text}
        </div>
      )}
    </div>
  );
}
