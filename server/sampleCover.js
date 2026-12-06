const palettes = {
  'Kejuruan IT': ['#0b3d2e', '#146c43', '#f0b429'],
  'Buku Pelajaran': ['#16324f', '#1f4e79', '#e9c46a'],
  Fiksi: ['#5b2333', '#7f2d3f', '#f4a261'],
  Referensi: ['#3d2b1f', '#6b4c3a', '#e9c46a'],
  Umum: ['#243b37', '#31554e', '#d9b26f'],
};

function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrap(text, maxChars, maxLines = 5) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) current = word;
    else if (`${current} ${word}`.length <= maxChars) current += ` ${word}`;
    else {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && text.length > lines.join(' ').length) {
    lines[lines.length - 1] = `${lines[lines.length - 1].replace(/[.,;:]$/, '')}...`;
  }
  return lines;
}

export function buildCoverSvg(book) {
  const palette = palettes[book.category] || palettes.Umum;
  const [dark, mid, accent] = palette;
  const titleLines = wrap(book.title, 20, 4);
  const titleTspans = titleLines
    .map(
      (line, index) =>
        `<tspan x="40" dy="${index === 0 ? 0 : 38}">${escapeXml(line)}</tspan>`,
    )
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="560" viewBox="0 0 400 560">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${dark}"/>
      <stop offset="1" stop-color="${mid}"/>
    </linearGradient>
    <pattern id="lines" width="26" height="26" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <line x1="0" y1="0" x2="0" y2="26" stroke="#ffffff" stroke-opacity="0.055" stroke-width="7"/>
    </pattern>
  </defs>
  <rect width="400" height="560" fill="url(#g)"/>
  <rect width="400" height="560" fill="url(#lines)"/>
  <circle cx="340" cy="90" r="110" fill="${accent}" opacity="0.12"/>
  <circle cx="60" cy="500" r="150" fill="${accent}" opacity="0.08"/>
  <rect x="0" y="0" width="14" height="560" fill="${accent}" opacity="0.8"/>
  <text x="40" y="55" fill="#ffffff" opacity="0.6" font-family="Verdana, sans-serif" font-size="9" letter-spacing="2">PERPUSTAKAAN SMK IGN</text>
  <rect x="40" y="76" width="54" height="4" rx="2" fill="${accent}"/>
  <text fill="#fffdf7" font-family="Georgia, 'Times New Roman', serif" font-size="28" font-weight="bold">
    <tspan x="40" y="210">${titleTspans}</tspan>
  </text>
  <text x="40" y="390" fill="${accent}" font-family="Verdana, sans-serif" font-size="12" font-weight="bold">${escapeXml(book.author)}</text>
  <text x="40" y="414" fill="#ffffff" opacity="0.55" font-family="Verdana, sans-serif" font-size="9">${escapeXml(book.category)}</text>
  <line x1="40" y1="455" x2="130" y2="455" stroke="#ffffff" opacity="0.3"/>
  <text x="40" y="485" fill="#ffffff" opacity="0.65" font-family="Verdana, sans-serif" font-size="9">${escapeXml(book.publisher || '')}</text>
  <text x="40" y="505" fill="#ffffff" opacity="0.45" font-family="Verdana, sans-serif" font-size="9">${escapeXml(book.publish_year || '')}</text>
  <text x="330" y="530" fill="${accent}" opacity="0.85" font-family="Verdana, sans-serif" font-size="9" font-weight="bold">${escapeXml(book.book_code)}</text>
</svg>`;
}
