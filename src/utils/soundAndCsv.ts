/**
 * Synthesizes festive Web Audio API chimes for gift box opening and card reveal
 * without requiring external MP3 assets.
 */
export function playFestiveChime(type: 'drumroll' | 'reveal' | 'tick' | 'door'): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === 'door') {
      // Warm magical harp sweep as Christmas chalet doors open
      const notes = [293.66, 369.99, 440, 587.33, 739.99, 880];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const startAt = now + 0.18 + idx * 0.09;
        osc.frequency.setValueAtTime(freq, startAt);
        gain.gain.setValueAtTime(0.075, startAt);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.75);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + 0.75);
      });
      return;
    }

    if (type === 'tick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
      return;
    }

    if (type === 'drumroll') {
      const notes = [330, 392, 440, 494, 523.25, 587.33, 659.25];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const startAt = now + idx * 0.25;
        osc.frequency.setValueAtTime(freq, startAt);
        gain.gain.setValueAtTime(0.05, startAt);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + 0.22);
      });
      return;
    }

    if (type === 'reveal') {
      // Warm major chord arpeggio (C5 - E5 - G5 - C6)
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const startAt = now + idx * 0.07;
        osc.frequency.setValueAtTime(freq, startAt);
        gain.gain.setValueAtTime(0.1, startAt);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + 0.65);
      });
    }
  } catch {
    // Ignore if browser blocks autoplay audio
  }
}

/**
 * Exports rows as a UTF-8 BOM CSV file so Excel opens Vietnamese diacritics cleanly.
 */
export function downloadUtf8Csv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];

  // Prepend UTF-8 BOM (\uFEFF) for Vietnamese Excel compatibility
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
