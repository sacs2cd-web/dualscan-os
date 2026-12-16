/* SPDX-License-Identifier: MIT — Standalone browser preview adapter. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const nextButton = $('next-button');
  const list = $('track-list');
  const search = $('search');
  let catalog;
  let current;
  let visibleRows = [];

  const formatTime = value => {
    const seconds = Math.max(0, Math.floor(Number(value) || 0));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  };
  function showTrack(track) {
    current = track;
    $('track-title').textContent = track.title || track.id;
    $('track-artist').textContent = track.artist || 'VisaUSD™ Radio';
    $('track-position').textContent = `${String(catalog.songs.indexOf(track) + 1).padStart(2, '0')} / ${catalog.songs.length}`;
    $('duration').textContent = formatTime(track.durationSeconds);
    for (const row of visibleRows) {
      const active = row.dataset.trackId === track.id;
      row.classList.toggle('is-current', active);
      if (active) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
    }
  }

  function renderLibrary() {
    const query = search.value.trim().toLocaleLowerCase();
    const tracks = catalog.songs.filter(track => `${track.title || ''} ${track.artist || ''} ${track.album || ''}`.toLocaleLowerCase().includes(query));
    const fragment = document.createDocumentFragment();
    visibleRows = [];
    for (const track of tracks) {
      const index = catalog.songs.indexOf(track);
      const row = document.createElement('button');
      row.className = 'track-row';
      row.type = 'button';
      row.dataset.trackId = track.id;
      row.setAttribute('aria-label', `Show details for ${track.title || track.id} by ${track.artist || 'VisaUSD™ Radio'}`);
      const number = document.createElement('span');
      number.className = 'track-number'; number.textContent = String(index + 1).padStart(2, '0');
      const titleCell = document.createElement('span'); titleCell.className = 'track-title-cell';
      const cover = document.createElement('span'); cover.className = 'track-cover'; cover.setAttribute('aria-hidden', 'true');
      const img = document.createElement('img'); img.src = 'assets/visausd-logomark.png'; img.alt = ''; img.loading = 'lazy';
      cover.append(img);
      const copy = document.createElement('span'); copy.className = 'track-copy';
      const title = document.createElement('strong'); title.textContent = track.title || track.id;
      const artist = document.createElement('small'); artist.textContent = track.artist || 'VisaUSD™ Radio';
      copy.append(title, artist); titleCell.append(cover, copy);
      const format = document.createElement('span'); format.className = 'format-tag'; format.textContent = 'OGG VORBIS';
      const duration = document.createElement('span'); duration.className = 'track-time'; duration.textContent = formatTime(track.durationSeconds);
      const arrow = document.createElement('span'); arrow.className = 'row-play'; arrow.textContent = '↗'; arrow.setAttribute('aria-hidden', 'true');
      row.append(number, titleCell, format, duration, arrow);
      row.addEventListener('click', () => {
        showTrack(track);
        $('station').scrollIntoView({ block: 'start' });
      });
      fragment.append(row); visibleRows.push(row);
    }
    if (!tracks.length) {
      const empty = document.createElement('p'); empty.className = 'empty-state'; empty.textContent = 'No tracks found. Try another title or artist.'; fragment.append(empty);
    }
    list.replaceChildren(fragment);
    $('song-count').textContent = String(tracks.length);
    $('library-caption').textContent = query ? `${tracks.length} MATCHING ${tracks.length === 1 ? 'TRACK' : 'TRACKS'}` : 'THE COMPLETE COLLECTION';
    if (current) showTrack(current);
  }

  nextButton.addEventListener('click', () => {
    const songs = catalog.songs;
    showTrack(songs[(songs.indexOf(current) + 1) % songs.length]);
  });
  search.addEventListener('input', () => { if (catalog) renderLibrary(); });

  async function initialize() {
    try {
      const response = await fetch('config/playlist.json');
      if (!response.ok) throw new Error();
      const library = await response.json();
      if (!library.songs?.length) throw new Error();
      catalog = library;
      current = catalog.songs[0];
      renderLibrary();
      nextButton.disabled = false;
    } catch {
      list.replaceChildren();
      $('error-message').hidden = false;
      $('error-message').textContent = 'The track list is unavailable. Please reload this page.';
    }
  }
  initialize();
})();
