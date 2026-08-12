export function buildGoogleCalendarLink(notice) {
  if (!notice.eventStart || !notice.eventEnd) return null;
  const fmt = (dStr) => new Date(dStr).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  
  const start = fmt(notice.eventStart);
  const end = fmt(notice.eventEnd);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: notice.title,
    details: notice.description,
    location: notice.location || '',
    dates: `${start}/${end}`,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildIcsDataUri(notice) {
  if (!notice.eventStart || !notice.eventEnd) return null;
  const fmt = (dStr) => new Date(dStr).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const start = fmt(notice.eventStart);
  const end = fmt(notice.eventEnd);

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${notice.id}@saavi-notice-board`,
    `DTSTAMP:${fmt(new Date().toISOString())}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${notice.title}`,
    `DESCRIPTION:${notice.description}`,
    `LOCATION:${notice.location || ''}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(icsLines.join('\r\n'));
}
