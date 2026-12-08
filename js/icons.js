// Petits dessins faits main (SVG), pour ne dépendre d'aucune bibliothèque d'icônes.
const s = (body, vb = '0 0 24 24') =>
  `<svg viewBox="${vb}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const icons = {
  read: s('<path d="M3 6.2c3.1-1.3 6.1-1.1 9 .9v12.4c-2.9-2-5.9-2.2-9-.9z"/><path d="M21 6.2c-3.1-1.3-6.1-1.1-9 .9v12.4c2.9-2 5.9-2.2 9-.9z"/>'),
  list: s('<path d="M9 6.5h11M9 12h11M9 17.5h7"/><path d="M4.2 5.6c.6-.5 1.5-.2 1.6.6.1.9-.8 1.5-1.6 1-.6-.4-.6-1.2 0-1.6zM4.2 11.1c.6-.5 1.5-.2 1.6.6.1.9-.8 1.5-1.6 1-.6-.4-.6-1.2 0-1.6zM4.2 16.6c.6-.5 1.5-.2 1.6.6.1.9-.8 1.5-1.6 1-.6-.4-.6-1.2 0-1.6z"/>'),
  journal: s('<path d="M6 3.5h11.5a1.5 1.5 0 0 1 1.5 1.5v14.5a1.5 1.5 0 0 1-1.5 1.5H6z"/><path d="M6 3.5v17M3.8 7.5H8M3.8 12H8M3.8 16.5H8"/><path d="M12.6 15.4s-2.9-1.8-2.9-3.7c0-1.6 2.1-2.1 2.9-.7.8-1.4 2.9-.9 2.9.7 0 1.9-2.9 3.7-2.9 3.7z"/>'),
  settings: s('<path d="M4 7.5h9M18 7.5h2M4 16.5h3M11 16.5h9"/><circle cx="15.5" cy="7.5" r="2.3"/><circle cx="8.6" cy="16.5" r="2.3"/>'),
  back: s('<path d="M14.5 5.5 8 12l6.5 6.5"/>'),
  next: s('<path d="M9.5 5.5 16 12l-6.5 6.5"/>'),
  close: s('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  type: s('<path d="M3.5 18.5 8 6l4.5 12.5M5 14.5h6"/><path d="M15 12.2c.7-1 1.7-1.4 2.8-1.2 1.3.3 1.9 1.2 1.9 2.6v4.9M19.7 15.2c-2.6-.4-4.9.2-4.9 1.9 0 1.6 2.4 2 4.9.2"/>'),
  pen: s('<path d="M15.6 4.6a2 2 0 0 1 2.9 0l.9.9a2 2 0 0 1 0 2.9L9 18.8 4.5 19.5l.7-4.5z"/><path d="M13.8 6.5l3.7 3.7"/>'),
  copy: s('<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6.2a1.7 1.7 0 0 0-1.7-1.7H6.2a1.7 1.7 0 0 0-1.7 1.7v7.6a1.7 1.7 0 0 0 1.7 1.7h2.3"/>'),
  share: s('<path d="M12 15V4M8 7.5 12 3.8l4 3.7"/><path d="M7.5 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1.5"/>'),
  search: s('<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>'),
  erase: s('<path d="M6.5 6.5l11 11"/><circle cx="12" cy="12" r="8"/>'),
  download: s('<path d="M12 4v11M8 11.2 12 15l4-3.8"/><path d="M5 19.5h14"/>'),
  upload: s('<path d="M12 15V4M8 7.8 12 4l4 3.8"/><path d="M5 19.5h14"/>'),
};

// La tulipe du mood board, en trait rose.
export const tulip = `<svg class="tulip" viewBox="0 0 64 96" aria-hidden="true">
  <path d="M32.5 50c-1.2 14 1.6 27-.4 44" fill="none" stroke="var(--sage-ink)" stroke-width="2" stroke-linecap="round"/>
  <path d="M31.5 82C19 78 11.5 66 9.5 53c10.5 3.6 19 13 22 29z" fill="var(--sage-soft)" stroke="var(--sage-ink)" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M33.4 73.5c9-4 16.4-13.8 21-27-10.2 3.4-18.4 13-21 27z" fill="var(--butter)" stroke="var(--sage-ink)" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M32 52.5c-12.6.4-18.3-10-17.3-24.3.4-7.4 3-13.4 7.3-17.6 2 8 5.8 12.3 10 14 4.6-1.8 8.4-6.4 10.4-14.4 4.2 4.4 6.7 10.4 7 18 .8 14.6-4.6 24.6-17.4 24.3z" fill="var(--blush)" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M32.2 52.4c-7.2-1.4-10.4-11-8.6-21.6 1.2-7.2 4.4-13.2 8.4-18 4 4.6 7.4 10.6 8.6 17.8 1.8 10.8-1.2 20.4-8.4 21.8z" fill="var(--petal)" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M27.5 33c.4-4 1.6-7.6 3.4-10.6" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>
</svg>`;

export const sparkle = `<svg class="sparkle" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5c.6 4.6 3.9 7.9 8.5 8.5-4.6.6-7.9 3.9-8.5 8.5-.6-4.6-3.9-7.9-8.5-8.5 4.6-.6 7.9-3.9 8.5-8.5z" fill="currentColor"/></svg>`;
