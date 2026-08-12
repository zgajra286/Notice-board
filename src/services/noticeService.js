import { supabase, isSupabaseConfigured } from './supabaseClient';

const LOCAL_STORAGE_NOTICES_KEY = 'saavi_notice_board_notices';

export async function fetchNotices() {
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('notices')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      return data.map(n => ({
        id: n.id,
        title: n.title,
        description: n.description,
        descriptionHi: n.description_hi,
        className: n.class_name,
        section: n.section,
        location: n.location,
        eventStart: n.event_start,
        eventEnd: n.event_end,
        voiceNote: n.voice_note_url,
        createdAt: n.created_at
      }));
    } catch (err) {
      console.warn('Supabase fetch failed, falling back to localStorage:', err);
    }
  }

  // Fallback to local storage
  const stored = localStorage.getItem(LOCAL_STORAGE_NOTICES_KEY);
  return stored ? JSON.parse(stored) : [];
}

export async function createNotice(noticePayload, voiceNoteBlob) {
  let voiceNoteUrl = null;

  if (voiceNoteBlob) {
    if (isSupabaseConfigured) {
      try {
        const fileName = `voice_${Date.now()}_${crypto.randomUUID()}.webm`;
        const { data, error } = await supabase.storage
          .from('voice-notes')
          .upload(fileName, voiceNoteBlob, {
            contentType: 'audio/webm',
            upsert: true
          });

        if (error) throw error;

        const { data: publicUrlData } = supabase.storage
          .from('voice-notes')
          .getPublicUrl(fileName);

        voiceNoteUrl = publicUrlData.publicUrl;
      } catch (storageErr) {
        console.warn('Supabase voice note upload failed, using DataURL:', storageErr);
        voiceNoteUrl = await blobToDataUrl(voiceNoteBlob);
      }
    } else {
      voiceNoteUrl = await blobToDataUrl(voiceNoteBlob);
    }
  }

  const newNotice = {
    id: crypto.randomUUID(),
    title: noticePayload.title,
    description: noticePayload.description,
    descriptionHi: noticePayload.descriptionHi,
    className: noticePayload.className,
    section: noticePayload.section,
    location: noticePayload.location,
    eventStart: noticePayload.eventStart,
    eventEnd: noticePayload.eventEnd,
    voiceNote: voiceNoteUrl,
    createdAt: new Date().toISOString()
  };

  if (isSupabaseConfigured) {
    try {
      const { error } = await supabase.from('notices').insert([{
        id: newNotice.id,
        title: newNotice.title,
        description: newNotice.description,
        description_hi: newNotice.descriptionHi,
        class_name: newNotice.className,
        section: newNotice.section,
        location: newNotice.location,
        event_start: newNotice.eventStart || null,
        event_end: newNotice.eventEnd || null,
        voice_note_url: newNotice.voiceNote
      }]);

      if (error) throw error;
    } catch (dbErr) {
      console.warn('Supabase insert failed, storing locally:', dbErr);
      saveToLocalStorage(newNotice);
    }
  } else {
    saveToLocalStorage(newNotice);
  }

  return newNotice;
}

export async function deleteNotice(id) {
  if (isSupabaseConfigured) {
    try {
      await supabase.from('notices').delete().eq('id', id);
    } catch (err) {
      console.warn('Failed to delete from Supabase:', err);
    }
  }

  const existing = await fetchNotices();
  const filtered = existing.filter(n => n.id !== id);
  localStorage.setItem(LOCAL_STORAGE_NOTICES_KEY, JSON.stringify(filtered));
  return filtered;
}

function saveToLocalStorage(notice) {
  const stored = localStorage.getItem(LOCAL_STORAGE_NOTICES_KEY);
  const existing = stored ? JSON.parse(stored) : [];
  existing.unshift(notice);
  localStorage.setItem(LOCAL_STORAGE_NOTICES_KEY, JSON.stringify(existing));
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
