import React, { useState, useEffect, useRef } from 'react';
import { Mic, Square, Trash2, RefreshCw } from 'lucide-react';

export default function VoiceRecorder({ recordedBlob, setRecordedBlob }) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const startRecording = async () => {
    try {
      // Clear previous recording if re-recording
      if (recordedBlob) {
        setRecordedBlob(null);
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      const chunks = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(chunks, { type: 'audio/webm' });
        setRecordedBlob(audioBlob);
        stream.getTracks().forEach(track => track.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        setRecordingTime(0);
      };

      recorder.start();
      setIsRecording(true);
      setRecordingTime(0);

      // Start elapsed timer
      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      alert('Microphone access failed or permission denied.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleReRecord = () => {
    setRecordedBlob(null);
    startRecording();
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <div className="voice-note-container">
      <div className="voice-note-label">
        <Mic size={14} /> Teacher's Voice Announcement (Optional)
      </div>

      {!recordedBlob && !isRecording && (
        <div>
          <button type="button" className="btn btn-secondary" onClick={startRecording}>
            <Mic size={14} /> Start Voice Recording
          </button>
        </div>
      )}

      {isRecording && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button type="button" className="btn btn-danger" onClick={stopRecording}>
            <Square size={14} /> Stop Recording
          </button>
          <span style={{ 
            fontFamily: 'JetBrains Mono, monospace', 
            fontWeight: 600, 
            color: 'var(--coral)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <span style={{ 
              width: '8px', 
              height: '8px', 
              borderRadius: '50%', 
              backgroundColor: 'var(--coral)', 
              display: 'inline-block',
              animation: 'pulse 1s infinite alternate' 
            }} />
            {formatTime(recordingTime)}
          </span>
        </div>
      )}

      {recordedBlob && !isRecording && (
        <div>
          <audio controls src={URL.createObjectURL(recordedBlob)} />
          <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
            <button type="button" className="btn btn-secondary" onClick={handleReRecord}>
              <RefreshCw size={12} /> Re-record
            </button>
            <button type="button" className="btn btn-danger" onClick={() => setRecordedBlob(null)}>
              <Trash2 size={12} /> Remove Voice
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
