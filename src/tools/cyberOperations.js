const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

const MORSE_MAP = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.',
  G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..',
  M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..', '0': '-----', '1': '.----', '2': '..---',
  '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...',
  '8': '---..', '9': '----.', ' ': '/',
};
const MORSE_REV = Object.fromEntries(Object.entries(MORSE_MAP).map(([k, v]) => [v, k]));

export const CYBER_CATEGORIES = ['Tümü', 'Kodlama', 'Şifreleme', 'Hash', 'Analiz', 'Biçim'];

export const CYBER_OPERATIONS = [
  // Kodlama (18)
  { id: 'from_base64', name: 'Base64 Çöz', category: 'Kodlama' },
  { id: 'to_base64', name: 'Base64 Kodla', category: 'Kodlama' },
  { id: 'from_base64url', name: 'Base64URL Çöz', category: 'Kodlama' },
  { id: 'to_base64url', name: 'Base64URL Kodla', category: 'Kodlama' },
  { id: 'to_base32', name: 'Base32 Kodla', category: 'Kodlama' },
  { id: 'from_base32', name: 'Base32 Çöz', category: 'Kodlama' },
  { id: 'to_base58', name: 'Base58 Kodla', category: 'Kodlama' },
  { id: 'from_base58', name: 'Base58 Çöz', category: 'Kodlama' },
  { id: 'to_hex', name: 'Hex Kodla', category: 'Kodlama' },
  { id: 'from_hex', name: 'Hex Çöz', category: 'Kodlama' },
  { id: 'from_hexdump', name: 'Hex Dump (xxd) Çöz', category: 'Kodlama' },
  { id: 'to_binary', name: 'Binary (01) Kodla', category: 'Kodlama' },
  { id: 'from_binary', name: 'Binary (01) Çöz', category: 'Kodlama' },
  { id: 'to_octal', name: "Octal (8'lik) Kodla", category: 'Kodlama' },
  { id: 'from_octal', name: "Octal (8'lik) Çöz", category: 'Kodlama' },
  { id: 'to_decimal', name: 'ASCII Decimal Kodla', category: 'Kodlama' },
  { id: 'from_decimal', name: 'ASCII Decimal Çöz', category: 'Kodlama' },
  { id: 'url_encode', name: 'URL Kodla', category: 'Kodlama' },
  { id: 'url_decode', name: 'URL Çöz', category: 'Kodlama' },
  { id: 'html_escape', name: 'HTML Entity Kodla', category: 'Kodlama' },
  { id: 'html_unescape', name: 'HTML Entity Çöz', category: 'Kodlama' },
  { id: 'to_unicode', name: 'Unicode Escape (\\u)', category: 'Kodlama' },
  { id: 'from_unicode', name: 'Unicode Unescape', category: 'Kodlama' },

  // Şifreleme (10)
  { id: 'rot13', name: 'ROT13', category: 'Şifreleme' },
  { id: 'rot47', name: 'ROT47 (ASCII)', category: 'Şifreleme' },
  { id: 'caesar', name: 'Sezar (Caesar) Kaydır', category: 'Şifreleme', param: 'shift', defaultParam: '3' },
  { id: 'atbash', name: 'Atbash Şifresi', category: 'Şifreleme' },
  { id: 'vigenere_enc', name: 'Vigenère Kodla', category: 'Şifreleme', param: 'key', defaultParam: 'KORA' },
  { id: 'vigenere_dec', name: 'Vigenère Çöz', category: 'Şifreleme', param: 'key', defaultParam: 'KORA' },
  { id: 'xor', name: 'XOR (Anahtarlı)', category: 'Şifreleme', param: 'key', defaultParam: 'kora' },
  { id: 'to_morse', name: 'Morse Kodu Kodla', category: 'Şifreleme' },
  { id: 'from_morse', name: 'Morse Kodu Çöz', category: 'Şifreleme' },
  { id: 'to_bacon', name: 'Baconian Şifresi', category: 'Şifreleme' },

  // Hash (6)
  { id: 'sha256', name: 'SHA-256 Özet', category: 'Hash' },
  { id: 'sha384', name: 'SHA-384 Özet', category: 'Hash' },
  { id: 'sha512', name: 'SHA-512 Özet', category: 'Hash' },
  { id: 'sha1', name: 'SHA-1 Özet', category: 'Hash' },
  { id: 'crc32', name: 'CRC32 Sağlama', category: 'Hash' },
  { id: 'hmac_sha256', name: 'HMAC-SHA256 (Anahtar)', category: 'Hash', param: 'key', defaultParam: 'gizli-anahtar' },

  // Analiz (9)
  { id: 'extract_urls', name: 'URL & IPv4 Ayıkla', category: 'Analiz' },
  { id: 'extract_emails', name: 'E-posta Ayıkla', category: 'Analiz' },
  { id: 'extract_hashes', name: 'Hash (MD5/SHA) Ayıkla', category: 'Analiz' },
  { id: 'defang', name: 'URL Defang (hxxp[.])', category: 'Analiz' },
  { id: 'fang', name: 'URL Fang (Temizle)', category: 'Analiz' },
  { id: 'jwt_decode', name: 'JWT Çöz (Header+Payload)', category: 'Analiz' },
  { id: 'unix_to_date', name: 'Unix Timestamp → Tarih', category: 'Analiz' },
  { id: 'date_to_unix', name: 'Tarih → Unix Timestamp', category: 'Analiz' },
  { id: 'entropy', name: 'Shannon Entropi Analizi', category: 'Analiz' },

  // Biçim (10)
  { id: 'json_pretty', name: 'JSON Biçimlendir', category: 'Biçim' },
  { id: 'json_minify', name: 'JSON Küçült (Minify)', category: 'Biçim' },
  { id: 'reverse', name: 'Ters Çevir (Karakter)', category: 'Biçim' },
  { id: 'reverse_words', name: 'Kelimeleri Ters Çevir', category: 'Biçim' },
  { id: 'sort_lines', name: 'Satırları Sırala (A-Z)', category: 'Biçim' },
  { id: 'sort_lines_desc', name: 'Satırları Sırala (Z-A)', category: 'Biçim' },
  { id: 'unique_lines', name: 'Tekrar Eden Satırları Sil', category: 'Biçim' },
  { id: 'remove_empty', name: 'Boş Satırları Temizle', category: 'Biçim' },
  { id: 'add_line_nums', name: 'Satır Numarası Ekle', category: 'Biçim' },
  { id: 'byte_stats', name: 'Karakter & Bayt İstatistiği', category: 'Biçim' },
];

function encodeBase32(bytes) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  while (output.length % 8 !== 0) output += '=';
  return output;
}

function decodeBase32(str) {
  const clean = str.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error(`Geçersiz Base32 karakteri: ${ch}`);
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

function encodeBase58(bytes) {
  if (bytes.length === 0) return '';
  let digits = [0];
  for (const byte of bytes) {
    let carry = byte;
    for (let i = 0; i < digits.length; i++) {
      carry += digits[i] << 8;
      digits[i] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }
  let res = '';
  for (const byte of bytes) {
    if (byte === 0) res += BASE58_ALPHABET[0];
    else break;
  }
  for (let i = digits.length - 1; i >= 0; i--) {
    res += BASE58_ALPHABET[digits[i]];
  }
  return res;
}

function decodeBase58(str) {
  const clean = str.trim();
  if (!clean) return new Uint8Array(0);
  let bytes = [0];
  for (const ch of clean) {
    const val = BASE58_ALPHABET.indexOf(ch);
    if (val === -1) throw new Error(`Geçersiz Base58 karakteri: ${ch}`);
    let carry = val;
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 255;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 255);
      carry >>= 8;
    }
  }
  for (const ch of clean) {
    if (ch === BASE58_ALPHABET[0]) bytes.push(0);
    else break;
  }
  return new Uint8Array(bytes.reverse());
}

function crc32(str) {
  const bytes = new TextEncoder().encode(str);
  let crc = 0xffffffff;
  for (const b of bytes) {
    crc ^= b;
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

function vigenere(text, key, decode = false) {
  const cleanKey = (key || 'KORA').toUpperCase().replace(/[^A-Z]/g, '') || 'KORA';
  let kIdx = 0;
  return text.replace(/[a-zA-Z]/g, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    const shift = cleanKey.charCodeAt(kIdx % cleanKey.length) - 65;
    kIdx++;
    const offset = decode ? (c.charCodeAt(0) - base - shift + 26) % 26 : (c.charCodeAt(0) - base + shift) % 26;
    return String.fromCharCode(base + offset);
  });
}

export async function runCyberOperation(input, op) {
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  switch (op.id) {
    case 'to_base64':
      return btoa(unescape(encodeURIComponent(input)));
    case 'from_base64':
      return decodeURIComponent(escape(atob(input.trim())));
    case 'to_base64url':
      return btoa(unescape(encodeURIComponent(input)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    case 'from_base64url': {
      const norm = input.trim().replace(/-/g, '+').replace(/_/g, '/');
      return decodeURIComponent(escape(atob(norm)));
    }
    case 'to_base32':
      return encodeBase32(enc.encode(input));
    case 'from_base32':
      return dec.decode(decodeBase32(input));
    case 'to_base58':
      return encodeBase58(enc.encode(input));
    case 'from_base58':
      return dec.decode(decodeBase58(input));
    case 'to_hex':
      return Array.from(enc.encode(input))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join(' ');
    case 'from_hex': {
      const clean = input.replace(/[^0-9a-fA-F]/g, '');
      const bytes = new Uint8Array(clean.length / 2);
      for (let i = 0; i < clean.length; i += 2) {
        bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
      }
      return dec.decode(bytes);
    }
    case 'from_hexdump': {
      const hexBytes = [];
      for (const line of input.split(/\r?\n/)) {
        // Strip leading offset (e.g. 00000000) and trailing |ascii| column
        const withoutAscii = line.replace(/\|.*\|?\s*$/, '');
        const withoutOffset = withoutAscii.replace(/^\s*[0-9a-fA-F]{4,16}\s+/, '');
        const pairs = withoutOffset.match(/\b[0-9a-fA-F]{2}\b/g);
        if (pairs) {
          for (const p of pairs) hexBytes.push(parseInt(p, 16));
        }
      }
      if (hexBytes.length === 0) throw new Error('Hex dump verisi bulunamadı');
      return dec.decode(new Uint8Array(hexBytes));
    }
    case 'to_binary':
      return Array.from(enc.encode(input))
        .map((b) => b.toString(2).padStart(8, '0'))
        .join(' ');
    case 'from_binary':
      return input.trim().split(/\s+/).map((b) => String.fromCharCode(parseInt(b, 2))).join('');
    case 'to_octal':
      return Array.from(enc.encode(input))
        .map((b) => b.toString(8).padStart(3, '0'))
        .join(' ');
    case 'from_octal':
      return input.trim().split(/\s+/).map((o) => String.fromCharCode(parseInt(o, 8))).join('');
    case 'to_decimal':
      return Array.from(enc.encode(input)).join(' ');
    case 'from_decimal':
      return input.trim().split(/\s+/).map((d) => String.fromCharCode(parseInt(d, 10))).join('');
    case 'url_encode':
      return encodeURIComponent(input);
    case 'url_decode':
      return decodeURIComponent(input);
    case 'html_escape':
      return input.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    case 'html_unescape':
      return input.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
    case 'to_unicode':
      return Array.from(input)
        .map((c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)
        .join('');
    case 'from_unicode':
      return input.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    case 'rot13':
      return input.replace(/[a-zA-Z]/g, (c) => {
        const base = c <= 'Z' ? 65 : 97;
        return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
      });
    case 'rot47':
      return input.replace(/[!-~]/g, (c) =>
        String.fromCharCode(33 + ((c.charCodeAt(0) - 33 + 47) % 94))
      );
    case 'caesar': {
      const shift = (((parseInt(op.paramVal, 10) || 0) % 26) + 26) % 26;
      return input.replace(/[a-zA-Z]/g, (c) => {
        const base = c <= 'Z' ? 65 : 97;
        return String.fromCharCode(((c.charCodeAt(0) - base + shift) % 26) + base);
      });
    }
    case 'atbash':
      return input.replace(/[a-zA-Z]/g, (c) => {
        const base = c <= 'Z' ? 65 : 97;
        return String.fromCharCode(base + (25 - (c.charCodeAt(0) - base)));
      });
    case 'vigenere_enc':
      return vigenere(input, op.paramVal, false);
    case 'vigenere_dec':
      return vigenere(input, op.paramVal, true);
    case 'xor': {
      const key = op.paramVal || 'kora';
      return Array.from(input)
        .map((ch, i) => String.fromCharCode(ch.charCodeAt(0) ^ key.charCodeAt(i % key.length)))
        .join('');
    }
    case 'to_morse':
      return input
        .toUpperCase()
        .split('')
        .map((c) => MORSE_MAP[c] || c)
        .join(' ');
    case 'from_morse':
      return input
        .trim()
        .split(/\s+/)
        .map((m) => MORSE_REV[m] || m)
        .join('');
    case 'to_bacon':
      return input
        .toUpperCase()
        .replace(/[^A-Z]/g, '')
        .split('')
        .map((c) =>
          (c.charCodeAt(0) - 65)
            .toString(2)
            .padStart(5, '0')
            .replace(/0/g, 'A')
            .replace(/1/g, 'B')
        )
        .join(' ');
    case 'sha256':
    case 'sha384':
    case 'sha512':
    case 'sha1': {
      const map = { sha256: 'SHA-256', sha384: 'SHA-384', sha512: 'SHA-512', sha1: 'SHA-1' };
      const buf = await crypto.subtle.digest(map[op.id], enc.encode(input));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    case 'crc32':
      return crc32(input);
    case 'hmac_sha256': {
      const keyData = enc.encode(op.paramVal || 'gizli-anahtar');
      const cryptoKey = await crypto.subtle.importKey(
        'raw',
        keyData,
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );
      const sig = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(input));
      return Array.from(new Uint8Array(sig))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    case 'extract_urls': {
      const m = input.match(/(https?:\/\/[^\s"'<>]+|\b(?:\d{1,3}\.){3}\d{1,3}\b)/g);
      return m ? Array.from(new Set(m)).join('\n') : 'Eşleşme bulunamadı.';
    }
    case 'extract_emails': {
      const m = input.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
      return m ? Array.from(new Set(m)).join('\n') : 'E-posta bulunamadı.';
    }
    case 'extract_hashes': {
      const m = input.match(/\b[a-fA-F0-9]{32,128}\b/g);
      return m ? Array.from(new Set(m)).join('\n') : 'Hash bulunamadı.';
    }
    case 'defang':
      return input.replace(/http/gi, 'hxxp').replace(/\./g, '[.]');
    case 'fang':
      return input.replace(/hxxp/gi, 'http').replace(/\[\.\]/g, '.');
    case 'jwt_decode': {
      const parts = input.trim().split('.');
      if (parts.length < 2) throw new Error('Geçersiz JWT');
      const h = decodeURIComponent(escape(atob(parts[0].replace(/-/g, '+').replace(/_/g, '/'))));
      const p = decodeURIComponent(escape(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))));
      return JSON.stringify({ header: JSON.parse(h), payload: JSON.parse(p) }, null, 2);
    }
    case 'unix_to_date': {
      const n = Number(input.trim());
      if (Number.isNaN(n)) throw new Error('Geçersiz timestamp');
      const ms = n < 1e12 ? n * 1000 : n;
      return new Date(ms).toLocaleString('tr-TR');
    }
    case 'date_to_unix': {
      const ts = Date.parse(input.trim());
      if (Number.isNaN(ts)) throw new Error('Geçersiz tarih (ör. 2026-11-29)');
      return String(Math.floor(ts / 1000));
    }
    case 'entropy': {
      if (!input.length) return '0 bit';
      const freq = {};
      for (const ch of input) freq[ch] = (freq[ch] || 0) + 1;
      let ent = 0;
      for (const k in freq) {
        const p = freq[k] / input.length;
        ent -= p * Math.log2(p);
      }
      return `Shannon Entropi: ${ent.toFixed(3)} bit/karakter (Toplam: ${(ent * input.length).toFixed(1)} bit)`;
    }
    case 'json_pretty':
      return JSON.stringify(JSON.parse(input), null, 2);
    case 'json_minify':
      return JSON.stringify(JSON.parse(input));
    case 'reverse':
      return Array.from(input).reverse().join('');
    case 'reverse_words':
      return input.split(/\s+/).reverse().join(' ');
    case 'sort_lines':
      return input.split('\n').sort((a, b) => a.localeCompare(b, 'tr')).join('\n');
    case 'sort_lines_desc':
      return input.split('\n').sort((a, b) => b.localeCompare(a, 'tr')).join('\n');
    case 'unique_lines':
      return Array.from(new Set(input.split('\n'))).join('\n');
    case 'remove_empty':
      return input.split('\n').filter((l) => l.trim() !== '').join('\n');
    case 'add_line_nums':
      return input.split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n');
    case 'byte_stats':
      return `Karakter: ${input.length} | Bayt (UTF-8): ${enc.encode(input).length} | Satır: ${input.split('\n').length}`;
    default:
      return input;
  }
}
