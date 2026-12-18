// Log secret redactor: replaces API keys, emails and card numbers in the
// brief's order, byte for byte. The work happens on the latin1 view of
// the bytes: every pattern names only ASCII, and the bytes of a
// multi-byte UTF-8 character are all >= 0x80 (never in a pattern's
// class, never a word character), so matches on the latin1 view are
// exactly the matches on the decoded text.
//
// Keys and cards use their patterns directly. Emails use a directed
// scan instead: the email pattern backtracks badly on real logs (its
// local-part class matches most of a line, so every failed start
// retries the whole run), while the scan below anchors on '@' and
// validates the domain with a sticky pattern, which picks the same
// split the email pattern's backtracking picks.
const fs = process.getBuiltinModule('fs');
const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = fs.readdirSync(inDir)[0];
const id = name.endsWith('.in') ? name.slice(0, -3) : name;

// Email local-part class [A-Za-z0-9._%+-]: 1 = in class.
function table(chars) {
  const t = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) t[chars.charCodeAt(i)] = 1;
  return t;
}
function range(t, a, b) { for (let c = a; c <= b; c++) t[c] = 1; return t; }
const LOC = range(range(range(table('._%+-'), 48, 57), 65, 90), 97, 122);

// Pass 2: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g -> [EMAIL]
// Anchor on '@'. An '@' with no local-class character before it (or
// none since the previous match) cannot start a match. The sticky
// domain pattern matches [A-Za-z0-9.-]+\.[A-Za-z]{2,} starting right
// after '@': its greedy first part backtracks to the rightmost dot
// that has two letters after it, then takes the whole letter run --
// the same end the email pattern reaches. The local part is the
// maximal local-class run ending at '@', never reaching before the
// end of the previous match.
const DOM_RE = /[A-Za-z0-9.-]+\.[A-Za-z]{2,}/y;
function emailPass(s) {
  const n = s.length;
  let parts = null, prev = 0, resume = 0, pos = 0;
  for (;;) {
    const q = s.indexOf('@', pos);
    if (q < 0) break;
    if (q === resume || !LOC[s.charCodeAt(q - 1)]) { pos = q + 1; continue; }
    DOM_RE.lastIndex = q + 1;
    const m = DOM_RE.exec(s);
    if (!m) { pos = q + 1; continue; }
    const end = q + 1 + m[0].length;
    let st = q;
    while (st > resume && LOC[s.charCodeAt(st - 1)]) st--;
    if (!parts) parts = [];
    if (st > prev) parts.push(s.slice(prev, st));
    parts.push('[EMAIL]');
    prev = end;
    resume = end;
    pos = end;
  }
  if (!parts) return s;
  if (prev < n) parts.push(s.slice(prev));
  return parts.join('');
}

const buf = fs.readFileSync(inDir + '/' + name);
const s0 = buf.toString('latin1');
// Pass 1: /(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g -> [KEY]
let s = s0.replace(/(?:sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g, '[KEY]');
s = emailPass(s);
// Pass 3: /\b(?:\d{4}[- ]?){3}\d{4}\b/g -> [CARD]
s = s.replace(/\b(?:\d{4}[- ]?){3}\d{4}\b/g, '[CARD]');
fs.writeFileSync(outDir + '/' + id + '.out', s === s0 ? buf : Buffer.from(s, 'latin1'));
process.exit(0);
