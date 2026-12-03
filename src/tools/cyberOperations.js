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

export const CYBER_CATEGORIES = ['Tümü', 'Kodlama', 'Şifreleme', 'Hash', 'Sıkıştırma', 'Analiz', 'Biçim'];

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
  { id: 'from_uuencode', name: 'UUEncode Çöz', category: 'Kodlama' },
  { id: 'to_uuencode', name: 'UUEncode Kodla', category: 'Kodlama' },
  { id: 'from_qp', name: 'Quoted-Printable Çöz', category: 'Kodlama' },
  { id: 'to_base85', name: 'ASCII85 / Base85 Kodla', category: 'Kodlama' },
  { id: 'from_base85', name: 'ASCII85 / Base85 Çöz', category: 'Kodlama' },
  { id: 'to_base45', name: 'Base45 Kodla', category: 'Kodlama' },
  { id: 'from_base45', name: 'Base45 Çöz', category: 'Kodlama' },
  { id: 'to_braille', name: 'Braille Alfabesi Kodla', category: 'Kodlama' },
  { id: 'from_braille', name: 'Braille Alfabesi Çöz', category: 'Kodlama' },
  { id: 'to_punycode', name: 'Punycode (IDN) Kodla', category: 'Kodlama' },
  { id: 'from_punycode', name: 'Punycode (xn--) Çöz', category: 'Kodlama' },

  // Şifreleme (23)
  { id: 'aes_gcm_enc', name: 'AES-GCM Şifrele (Base64)', category: 'Şifreleme', param: 'key', defaultParam: 'kora-gizli' },
  { id: 'aes_gcm_dec', name: 'AES-GCM Çöz (Base64)', category: 'Şifreleme', param: 'key', defaultParam: 'kora-gizli' },
  { id: 'aes_cbc_enc', name: 'AES-CBC Şifrele (Base64)', category: 'Şifreleme', param: 'key', defaultParam: 'kora-gizli' },
  { id: 'aes_cbc_dec', name: 'AES-CBC Çöz (Base64)', category: 'Şifreleme', param: 'key', defaultParam: 'kora-gizli' },
  { id: 'rc4_enc', name: 'RC4 (ARC4) Şifrele → Hex', category: 'Şifreleme', param: 'key', defaultParam: 'kora' },
  { id: 'rc4_dec', name: 'RC4 (ARC4) Çöz ← Hex', category: 'Şifreleme', param: 'key', defaultParam: 'kora' },
  { id: 'rot13', name: 'ROT13', category: 'Şifreleme' },
  { id: 'rot47', name: 'ROT47 (ASCII)', category: 'Şifreleme' },
  { id: 'caesar', name: 'Sezar (Caesar) Kaydır', category: 'Şifreleme', param: 'shift', defaultParam: '3' },
  { id: 'caesar_brute', name: 'Sezar Brute-Force (ROT1-25)', category: 'Şifreleme' },
  { id: 'atbash', name: 'Atbash Şifresi', category: 'Şifreleme' },
  { id: 'affine_enc', name: 'Affine Kodla (a,b)', category: 'Şifreleme', param: 'key', defaultParam: '5,8' },
  { id: 'affine_dec', name: 'Affine Çöz (a,b)', category: 'Şifreleme', param: 'key', defaultParam: '5,8' },
  { id: 'rail_fence_enc', name: 'Rail Fence (Çit) Kodla', category: 'Şifreleme', param: 'shift', defaultParam: '3' },
  { id: 'rail_fence_dec', name: 'Rail Fence (Çit) Çöz', category: 'Şifreleme', param: 'shift', defaultParam: '3' },
  { id: 'vigenere_enc', name: 'Vigenère Kodla', category: 'Şifreleme', param: 'key', defaultParam: 'KORA' },
  { id: 'vigenere_dec', name: 'Vigenère Çöz', category: 'Şifreleme', param: 'key', defaultParam: 'KORA' },
  { id: 'xor', name: 'XOR (Anahtarlı)', category: 'Şifreleme', param: 'key', defaultParam: 'kora' },
  { id: 'xor_brute', name: 'XOR Brute-Force (0-255)', category: 'Şifreleme' },
  { id: 'to_morse', name: 'Morse Kodu Kodla', category: 'Şifreleme' },
  { id: 'from_morse', name: 'Morse Kodu Çöz', category: 'Şifreleme' },
  { id: 'to_bacon', name: 'Baconian Kodla', category: 'Şifreleme' },
  { id: 'from_bacon', name: 'Baconian Çöz', category: 'Şifreleme' },
  { id: 'to_a1z26', name: 'A1Z26 Kodla (1-26)', category: 'Şifreleme' },
  { id: 'from_a1z26', name: 'A1Z26 Çöz', category: 'Şifreleme' },
  { id: 'to_nato', name: 'NATO Fonetik Kodla', category: 'Şifreleme' },
  { id: 'from_nato', name: 'NATO Fonetik Çöz', category: 'Şifreleme' },
  { id: 'to_tap', name: 'Tap Code Kodla', category: 'Şifreleme' },
  { id: 'from_tap', name: 'Tap Code Çöz', category: 'Şifreleme' },
  { id: 'to_polybius', name: 'Polybius Karesi Kodla', category: 'Şifreleme' },
  { id: 'from_polybius', name: 'Polybius Karesi Çöz', category: 'Şifreleme' },

  // Hash (9)
  { id: 'identify_hash', name: 'Hash Türü Tanımla (Analiz)', category: 'Hash' },
  { id: 'md5', name: 'MD5 Özet', category: 'Hash' },
  { id: 'sha256', name: 'SHA-256 Özet', category: 'Hash' },
  { id: 'sha384', name: 'SHA-384 Özet', category: 'Hash' },
  { id: 'sha512', name: 'SHA-512 Özet', category: 'Hash' },
  { id: 'sha1', name: 'SHA-1 Özet', category: 'Hash' },
  { id: 'crc32', name: 'CRC32 Sağlama', category: 'Hash' },
  { id: 'hmac_sha256', name: 'HMAC-SHA256 (Anahtar)', category: 'Hash', param: 'key', defaultParam: 'gizli-anahtar' },
  { id: 'hmac_sha512', name: 'HMAC-SHA512 (Anahtar)', category: 'Hash', param: 'key', defaultParam: 'gizli-anahtar' },

  // Sıkıştırma (4)
  { id: 'gzip_b64', name: 'Gzip Sıkıştır → Base64', category: 'Sıkıştırma' },
  { id: 'gunzip_b64', name: 'Gzip Aç ← Base64', category: 'Sıkıştırma' },
  { id: 'deflate_b64', name: 'Deflate Sıkıştır → Base64', category: 'Sıkıştırma' },
  { id: 'inflate_b64', name: 'Deflate Aç ← Base64', category: 'Sıkıştırma' },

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
      return input
        .replace(/&#(\d+);/g, (_, dec) => {
          const cp = parseInt(dec, 10);
          return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : _;
        })
        .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
          const cp = parseInt(hex, 16);
          return cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : _;
        })
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&nbsp;/g, ' ');
    case 'from_uuencode':
      return decodeUuencode(input);
    case 'to_uuencode':
      return encodeUuencode(input);
    case 'from_qp':
      return decodeQuotedPrintable(input);
    case 'to_base85':
      return encodeAscii85(input);
    case 'from_base85':
      return decodeAscii85(input);
    case 'to_base45':
      return encodeBase45(input);
    case 'from_base45':
      return decodeBase45(input);
    case 'to_braille':
      return input
        .toUpperCase()
        .split('')
        .map((c) => BRAILLE_MAP[c] || c)
        .join('');
    case 'from_braille':
      return Array.from(input)
        .map((c) => BRAILLE_REV[c] || c)
        .join('');
    case 'to_punycode': {
      const clean = input.trim();
      try {
        return new URL(clean.includes('://') ? clean : `https://${clean}`).hostname;
      } catch {
        return clean;
      }
    }
    case 'from_punycode':
      return decodePunycodeText(input);
    case 'to_tap':
      return encodeTapCode(input);
    case 'from_tap':
      return decodeTapCode(input);
    case 'to_polybius':
      return encodePolybius(input);
    case 'from_polybius':
      return decodePolybius(input);
    case 'identify_hash':
      return identifyHashFormat(input);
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
    case 'md5':
      return md5Hex(input);
    case 'hmac_sha512': {
      const keyData = enc.encode(op.paramVal || 'gizli-anahtar');
      const cryptoKey = await crypto.subtle.importKey(
        'raw',
        keyData,
        { name: 'HMAC', hash: 'SHA-512' },
        false,
        ['sign']
      );
      const sig = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(input));
      return Array.from(new Uint8Array(sig))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    case 'aes_gcm_enc':
      return aesEncryptB64(input, op.paramVal || 'kora-gizli', 'AES-GCM');
    case 'aes_gcm_dec':
      return aesDecryptB64(input, op.paramVal || 'kora-gizli', 'AES-GCM');
    case 'aes_cbc_enc':
      return aesEncryptB64(input, op.paramVal || 'kora-gizli', 'AES-CBC');
    case 'aes_cbc_dec':
      return aesDecryptB64(input, op.paramVal || 'kora-gizli', 'AES-CBC');
    case 'rc4_enc': {
      const data = enc.encode(input);
      const out = rc4Bytes(data, enc.encode(op.paramVal || 'kora'));
      return Array.from(out).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    case 'rc4_dec': {
      const hex = input.replace(/[^0-9a-fA-F]/g, '');
      if (hex.length % 2 !== 0) throw new Error('Geçersiz RC4 Hex uzunluğu');
      const bytes = new Uint8Array(hex.length / 2);
      for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
      const out = rc4Bytes(bytes, enc.encode(op.paramVal || 'kora'));
      return dec.decode(out);
    }
    case 'caesar_brute': {
      const lines = [];
      for (let s = 1; s <= 25; s++) {
        lines.push(`ROT+${String(s).padStart(2, '0')}: ${caesarShift(input, s)}`);
      }
      return lines.join('\n');
    }
    case 'affine_enc':
      return affineTransform(input, op.paramVal || '5,8', false);
    case 'affine_dec':
      return affineTransform(input, op.paramVal || '5,8', true);
    case 'rail_fence_enc':
      return railFenceEncrypt(input, parseInt(op.paramVal || '3', 10));
    case 'rail_fence_dec':
      return railFenceDecrypt(input, parseInt(op.paramVal || '3', 10));
    case 'xor_brute': {
      const bytes = enc.encode(input);
      const candidates = [];
      for (let k = 1; k < 256; k++) {
        let score = 0;
        let text = '';
        for (let i = 0; i < bytes.length; i++) {
          const ch = bytes[i] ^ k;
          if ((ch >= 32 && ch <= 126) || ch === 10 || ch === 13) {
            if ((ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) || ch === 32) score += 2;
            else score += 1;
            text += String.fromCharCode(ch);
          } else {
            score -= 5;
            text += '.';
          }
        }
        candidates.push({ k, score, text });
      }
      candidates.sort((a, b) => b.score - a.score);
      return candidates
        .slice(0, 10)
        .map((c) => `Key 0x${c.k.toString(16).padStart(2, '0')} (${c.k}): ${c.text}`)
        .join('\n');
    }
    case 'from_bacon': {
      const clean = input.toUpperCase().replace(/[^AB]/g, '');
      let out = '';
      for (let i = 0; i + 5 <= clean.length; i += 5) {
        const chunk = clean.slice(i, i + 5);
        const val = parseInt(chunk.replace(/A/g, '0').replace(/B/g, '1'), 2);
        if (val >= 0 && val < 26) out += String.fromCharCode(65 + val);
      }
      return out || 'Geçerli Baconian dizisi bulunamadı.';
    }
    case 'to_a1z26':
      return input
        .toUpperCase()
        .split('')
        .map((ch) => {
          const code = ch.charCodeAt(0);
          return code >= 65 && code <= 90 ? String(code - 64) : ch === ' ' ? '/' : '';
        })
        .filter(Boolean)
        .join('-');
    case 'from_a1z26':
      return input
        .split(/[\s,-]+/)
        .map((tok) => {
          if (tok === '/') return ' ';
          const n = parseInt(tok, 10);
          return n >= 1 && n <= 26 ? String.fromCharCode(64 + n) : '';
        })
        .join('');
    case 'to_nato':
      return input
        .toUpperCase()
        .split('')
        .map((ch) => NATO_MAP[ch] || (ch === ' ' ? '/' : ch))
        .join(' ');
    case 'from_nato':
      return input
        .trim()
        .split(/\s+/)
        .map((tok) => (tok === '/' ? ' ' : NATO_REV[tok.toUpperCase()] ?? tok))
        .join('');
    case 'gzip_b64':
      return compressToB64(input, 'gzip');
    case 'gunzip_b64':
      return decompressFromB64(input, 'gzip');
    case 'deflate_b64':
      return compressToB64(input, 'deflate');
    case 'inflate_b64':
      return decompressFromB64(input, 'deflate');
    default:
      return input;
  }
}

const NATO_MAP = {
  A: 'Alfa', B: 'Bravo', C: 'Charlie', D: 'Delta', E: 'Echo', F: 'Foxtrot',
  G: 'Golf', H: 'Hotel', I: 'India', J: 'Juliett', K: 'Kilo', L: 'Lima',
  M: 'Mike', N: 'November', O: 'Oscar', P: 'Papa', Q: 'Quebec', R: 'Romeo',
  S: 'Sierra', T: 'Tango', U: 'Uniform', V: 'Victor', W: 'Whiskey', X: 'X-ray',
  Y: 'Yankee', Z: 'Zulu', '0': 'Zero', '1': 'One', '2': 'Two', '3': 'Three',
  '4': 'Four', '5': 'Five', '6': 'Six', '7': 'Seven', '8': 'Eight', '9': 'Nine',
};
const NATO_REV = Object.fromEntries(Object.entries(NATO_MAP).map(([k, v]) => [v.toUpperCase(), k]));

function caesarShift(str, shift) {
  const s = ((shift % 26) + 26) % 26;
  return str.replace(/[a-zA-Z]/g, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + s) % 26) + base);
  });
}

function modInverse(a, m) {
  const norm = ((a % m) + m) % m;
  for (let x = 1; x < m; x++) {
    if ((norm * x) % m === 1) return x;
  }
  return -1;
}

function affineTransform(str, param, decrypt) {
  const parts = String(param || '5,8').split(/[\s,;]+/).map((n) => parseInt(n, 10));
  const a = Number.isFinite(parts[0]) ? parts[0] : 5;
  const b = Number.isFinite(parts[1]) ? parts[1] : 8;
  const aInv = decrypt ? modInverse(a, 26) : 1;
  if (decrypt && aInv === -1) throw new Error("'a' katsayısı 26 ile aralarında asal olmalı (ör. 1,3,5,7,9,11,15,17,19,21,23,25)");
  return str.replace(/[a-zA-Z]/g, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    const x = c.charCodeAt(0) - base;
    const y = decrypt ? ((aInv * (x - b)) % 26 + 26) % 26 : ((a * x + b) % 26 + 26) % 26;
    return String.fromCharCode(y + base);
  });
}

function railFenceEncrypt(text, railsRaw) {
  const rails = Math.max(2, Math.min(20, Number.isFinite(railsRaw) ? railsRaw : 3));
  const fence = Array.from({ length: rails }, () => '');
  let row = 0;
  let dir = 1;
  for (const ch of text) {
    fence[row] += ch;
    if (row === 0) dir = 1;
    else if (row === rails - 1) dir = -1;
    row += dir;
  }
  return fence.join('');
}

function railFenceDecrypt(cipher, railsRaw) {
  const rails = Math.max(2, Math.min(20, Number.isFinite(railsRaw) ? railsRaw : 3));
  const chars = Array.from(cipher);
  const len = chars.length;
  if (len === 0) return '';
  const pattern = new Array(len);
  let row = 0;
  let dir = 1;
  for (let i = 0; i < len; i++) {
    pattern[i] = row;
    if (row === 0) dir = 1;
    else if (row === rails - 1) dir = -1;
    row += dir;
  }
  const counts = new Array(rails).fill(0);
  for (const r of pattern) counts[r] += 1;
  const buckets = [];
  let idx = 0;
  for (let r = 0; r < rails; r++) {
    buckets.push(chars.slice(idx, idx + counts[r]));
    idx += counts[r];
  }
  const pos = new Array(rails).fill(0);
  let out = '';
  for (const r of pattern) {
    out += buckets[r][pos[r]++];
  }
  return out;
}

function rc4Bytes(data, key) {
  const k = key.length ? key : new Uint8Array([0]);
  const S = new Uint8Array(256);
  for (let i = 0; i < 256; i++) S[i] = i;
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + S[i] + k[i % k.length]) & 255;
    [S[i], S[j]] = [S[j], S[i]];
  }
  const out = new Uint8Array(data.length);
  let i = 0;
  j = 0;
  for (let n = 0; n < data.length; n++) {
    i = (i + 1) & 255;
    j = (j + S[i]) & 255;
    [S[i], S[j]] = [S[j], S[i]];
    out[n] = data[n] ^ S[(S[i] + S[j]) & 255];
  }
  return out;
}

async function deriveAesKey(password, salt, alg, usage) {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    baseKey,
    { name: alg, length: 256 },
    false,
    [usage]
  );
}

async function aesEncryptB64(plainText, password, alg) {
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const ivLen = alg === 'AES-GCM' ? 12 : 16;
  const iv = crypto.getRandomValues(new Uint8Array(ivLen));
  const key = await deriveAesKey(password, salt, alg, 'encrypt');
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: alg, iv }, key, enc.encode(plainText)));
  const combined = new Uint8Array(salt.length + iv.length + ct.length);
  combined.set(salt, 0);
  combined.set(iv, salt.length);
  combined.set(ct, salt.length + iv.length);
  let bin = '';
  for (const b of combined) bin += String.fromCharCode(b);
  return btoa(bin);
}

async function aesDecryptB64(b64Text, password, alg) {
  const clean = b64Text.replace(/\s+/g, '');
  const bin = atob(clean);
  const all = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) all[i] = bin.charCodeAt(i);
  const ivLen = alg === 'AES-GCM' ? 12 : 16;
  if (all.length <= 16 + ivLen) throw new Error('Geçersiz şifreli veri');
  const salt = all.slice(0, 16);
  const iv = all.slice(16, 16 + ivLen);
  const ct = all.slice(16 + ivLen);
  const key = await deriveAesKey(password, salt, alg, 'decrypt');
  const plain = await crypto.subtle.decrypt({ name: alg, iv }, key, ct);
  return new TextDecoder().decode(plain);
}

async function compressToB64(text, format) {
  if (typeof CompressionStream === 'undefined') throw new Error('Tarayıcı CompressionStream desteklemiyor');
  const stream = new Blob([new TextEncoder().encode(text)]).stream().pipeThrough(new CompressionStream(format));
  const buf = await new Response(stream).arrayBuffer();
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

async function decompressFromB64(b64, format) {
  if (typeof DecompressionStream === 'undefined') throw new Error('Tarayıcı DecompressionStream desteklemiyor');
  const bin = atob(b64.replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format));
  const buf = await new Response(stream).arrayBuffer();
  return new TextDecoder().decode(buf);
}

function md5Hex(str) {
  const utf8 = unescape(encodeURIComponent(str));
  const n = utf8.length;
  const words = [];
  for (let i = 0; i < n; i++) words[i >> 2] |= utf8.charCodeAt(i) << ((i % 4) * 8);
  words[n >> 2] |= 0x80 << ((n % 4) * 8);
  words[(((n + 8) >> 6) << 4) + 14] = n * 8;

  const K = [
    0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613, 0xfd469501,
    0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be, 0x6b901122, 0xfd987193, 0xa679438e, 0x49b40821,
    0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d, 0x02441453, 0xd8a1e681, 0xe7d3fbc8,
    0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed, 0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a,
    0xfffa3942, 0x8771f681, 0x6d9d6122, 0xfde5380c, 0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70,
    0x289b7ec6, 0xeaa127fa, 0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665,
    0xf4292244, 0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
    0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1, 0xf7537e82, 0xbd3af235, 0x2ad7d2bb, 0xeb86d391,
  ];
  const S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let i = 0; i < words.length; i += 16) {
    let A = a0, B = b0, C = c0, D = d0;
    for (let j = 0; j < 64; j++) {
      let F, g;
      if (j < 16) { F = (B & C) | (~B & D); g = j; }
      else if (j < 32) { F = (D & B) | (~D & C); g = (5 * j + 1) % 16; }
      else if (j < 48) { F = B ^ C ^ D; g = (3 * j + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * j) % 16; }
      const tmp = D;
      D = C;
      C = B;
      const sum = (A + F + K[j] + (words[i + g] | 0)) | 0;
      const rot = (sum << S[j]) | (sum >>> (32 - S[j]));
      B = (B + rot) | 0;
      A = tmp;
    }
    a0 = (a0 + A) | 0;
    b0 = (b0 + B) | 0;
    c0 = (c0 + C) | 0;
    d0 = (d0 + D) | 0;
  }

  return [a0, b0, c0, d0]
    .map((w) =>
      [0, 8, 16, 24].map((sh) => ((w >>> sh) & 255).toString(16).padStart(2, '0')).join('')
    )
    .join('');
}

function decodeUuencode(text) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const bytes = [];
  let started = false;
  const hasHeader = lines.some((l) => /^begin\s+[0-7]{3,4}\s+/i.test(l.trim()));

  for (const rawLine of lines) {
    const line = rawLine.replace(/\r$/, '');
    if (hasHeader && !started) {
      if (/^begin\s+[0-7]{3,4}\s+/i.test(line.trim())) started = true;
      continue;
    }
    if (line.trim() === 'end' || line === '`' || line === '') {
      if (line.trim() === 'end') break;
      continue;
    }
    const lenCode = line.charCodeAt(0);
    const lineLen = lenCode === 96 ? 0 : (lenCode - 32) & 63;
    if (lineLen <= 0) continue;

    let pos = 1;
    let written = 0;
    while (written < lineLen && pos < line.length) {
      const c0 = ((line.charCodeAt(pos++) || 32) - 32) & 63;
      const c1 = ((line.charCodeAt(pos++) || 32) - 32) & 63;
      const c2 = ((line.charCodeAt(pos++) || 32) - 32) & 63;
      const c3 = ((line.charCodeAt(pos++) || 32) - 32) & 63;

      const b0 = (c0 << 2) | (c1 >> 4);
      const b1 = ((c1 & 15) << 4) | (c2 >> 2);
      const b2 = ((c2 & 3) << 6) | c3;

      if (written < lineLen) { bytes.push(b0); written++; }
      if (written < lineLen) { bytes.push(b1); written++; }
      if (written < lineLen) { bytes.push(b2); written++; }
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}


function encodeUuencode(text, filename = 'data.txt') {
  const bytes = new TextEncoder().encode(text);
  const out = [`begin 0644 ${filename}`];
  const encChar = (v) => String.fromCharCode(v === 0 ? 96 : (v & 63) + 32);

  for (let i = 0; i < bytes.length; i += 45) {
    const chunk = bytes.slice(i, i + 45);
    let line = encChar(chunk.length);
    for (let j = 0; j < chunk.length; j += 3) {
      const b0 = chunk[j] ?? 0;
      const b1 = chunk[j + 1] ?? 0;
      const b2 = chunk[j + 2] ?? 0;
      line += encChar(b0 >> 2);
      line += encChar(((b0 & 3) << 4) | (b1 >> 4));
      line += encChar(((b1 & 15) << 2) | (b2 >> 6));
      line += encChar(b2 & 63);
    }
    out.push(line);
  }
  out.push('`');
  out.push('end');
  return out.join('\n');
}

function decodeQuotedPrintable(text) {
  const cleaned = String(text || '').replace(/=\r?\n/g, '');
  const bytes = [];
  for (let i = 0; i < cleaned.length; i++) {
    if (cleaned[i] === '=' && /^[0-9a-fA-F]{2}$/.test(cleaned.slice(i + 1, i + 3))) {
      bytes.push(parseInt(cleaned.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(cleaned.charCodeAt(i) & 255);
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

function identifyHashFormat(raw) {
  const s = String(raw || '').trim();
  const lines = [];
  if (/^[a-fA-F0-9]{32}$/.test(s)) {
    lines.push('Olası Türler: MD5 (128-bit), NTLM, MD4');
  } else if (/^[a-fA-F0-9]{40}$/.test(s)) {
    lines.push('Olası Türler: SHA-1 (160-bit), RIPEMD-160');
  } else if (/^[a-fA-F0-9]{56}$/.test(s)) {
    lines.push('Olası Türler: SHA-224, SHA3-224');
  } else if (/^[a-fA-F0-9]{64}$/.test(s)) {
    lines.push('Olası Türler: SHA-256 (256-bit), SHA3-256, BLAKE2s');
  } else if (/^[a-fA-F0-9]{96}$/.test(s)) {
    lines.push('Olası Türler: SHA-384 (384-bit), SHA3-384');
  } else if (/^[a-fA-F0-9]{128}$/.test(s)) {
    lines.push('Olası Türler: SHA-512 (512-bit), SHA3-512, Whirlpool');
  } else if (/^\$2[aby]\$\d{2}\$/.test(s)) {
    lines.push('Olası Tür: bcrypt');
  } else if (/^\$argon2(id|i|d)\$/.test(s)) {
    lines.push('Olası Tür: Argon2');
  } else if (/^\$6\$/.test(s)) {
    lines.push('Olası Tür: SHA-512 Crypt (Linux shadow)');
  } else if (/^[a-fA-F0-9]{8}$/.test(s)) {
    lines.push('Olası Tür: CRC32 / Adler-32');
  } else {
    lines.push('Standart sabit uzunluklu hash formatı eşleşmedi.');
  }
  lines.push(`Uzunluk: ${s.length} karakter`);
  lines.push('Not: Kriptografik hash özetleri tek yönlüdür; doğrudan geri çözülemez (ancak sözlük/rainbow tablosu ile eşleştirilebilir).');
  return lines.join('\n');
}

function encodeAscii85(text) {
  const bytes = new TextEncoder().encode(text);
  let out = '<~';
  for (let i = 0; i < bytes.length; i += 4) {
    const chunkLen = Math.min(4, bytes.length - i);
    let val = 0;
    for (let j = 0; j < 4; j++) {
      val = val * 256 + (j < chunkLen ? bytes[i + j] : 0);
    }
    if (chunkLen === 4 && val === 0) {
      out += 'z';
      continue;
    }
    const chars = [];
    for (let j = 4; j >= 0; j--) {
      chars[j] = String.fromCharCode((val % 85) + 33);
      val = Math.floor(val / 85);
    }
    out += chars.slice(0, chunkLen + 1).join('');
  }
  return out + '~>';
}

function decodeAscii85(text) {
  let s = String(text || '').trim();
  if (s.startsWith('<~')) s = s.slice(2);
  if (s.endsWith('~>')) s = s.slice(0, -2);
  s = s.replace(/\s+/g, '').replace(/z/g, '!!!!!');
  const bytes = [];
  for (let i = 0; i < s.length; i += 5) {
    const chunk = s.slice(i, i + 5);
    if (chunk.length < 2) break;
    const pad = 5 - chunk.length;
    const full = chunk + 'u'.repeat(pad);
    let val = 0;
    for (let j = 0; j < 5; j++) {
      const code = full.charCodeAt(j) - 33;
      if (code < 0 || code > 84) throw new Error('Geçersiz ASCII85 karakteri');
      val = val * 85 + code;
    }
    const outBytes = [(val >>> 24) & 255, (val >>> 16) & 255, (val >>> 8) & 255, val & 255];
    for (let j = 0; j < 4 - pad; j++) bytes.push(outBytes[j]);
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

const BASE45_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

function encodeBase45(text) {
  const bytes = new TextEncoder().encode(text);
  let out = '';
  for (let i = 0; i < bytes.length; i += 2) {
    if (i + 1 < bytes.length) {
      const n = bytes[i] * 256 + bytes[i + 1];
      const e = Math.floor(n / (45 * 45));
      const rem = n % (45 * 45);
      const d = Math.floor(rem / 45);
      const c = rem % 45;
      out += BASE45_ALPHABET[c] + BASE45_ALPHABET[d] + BASE45_ALPHABET[e];
    } else {
      const n = bytes[i];
      const d = Math.floor(n / 45);
      const c = n % 45;
      out += BASE45_ALPHABET[c] + BASE45_ALPHABET[d];
    }
  }
  return out;
}

function decodeBase45(text) {
  const s = String(text || '').toUpperCase().replace(/\r?\n/g, '');
  const bytes = [];
  for (let i = 0; i < s.length; i += 3) {
    const c = BASE45_ALPHABET.indexOf(s[i]);
    const d = BASE45_ALPHABET.indexOf(s[i + 1]);
    if (c === -1 || d === -1) throw new Error('Geçersiz Base45 verisi');
    if (i + 2 < s.length) {
      const e = BASE45_ALPHABET.indexOf(s[i + 2]);
      if (e === -1) throw new Error('Geçersiz Base45 verisi');
      const n = c + d * 45 + e * 45 * 45;
      if (n > 65535) throw new Error('Base45 taşması');
      bytes.push((n >> 8) & 255, n & 255);
    } else {
      bytes.push((c + d * 45) & 255);
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

const BRAILLE_MAP = {
  A: '⠁', B: '⠃', C: '⠉', D: '⠙', E: '⠑', F: '⠋', G: '⠛', H: '⠓', I: '⠊', J: '⠚',
  K: '⠅', L: '⠇', M: '⠍', N: '⠝', O: '⠕', P: '⠏', Q: '⠟', R: '⠗', S: '⠎', T: '⠞',
  U: '⠥', V: '⠧', W: '⠺', X: '⠭', Y: '⠽', Z: '⠵',
  '1': '⠁', '2': '⠃', '3': '⠉', '4': '⠙', '5': '⠑', '6': '⠋', '7': '⠛', '8': '⠓', '9': '⠊', '0': '⠚',
};
const BRAILLE_REV = Object.fromEntries(
  Object.entries(BRAILLE_MAP)
    .filter(([k]) => /[A-Z]/.test(k))
    .map(([k, v]) => [v, k])
);

const POLYBIUS_GRID = [
  ['A', 'B', 'C', 'D', 'E'],
  ['F', 'G', 'H', 'I', 'K'],
  ['L', 'M', 'N', 'O', 'P'],
  ['Q', 'R', 'S', 'T', 'U'],
  ['V', 'W', 'X', 'Y', 'Z'],
];

function encodeTapCode(text) {
  const out = [];
  for (const ch of text.toUpperCase().replace(/J/g, 'I')) {
    if (ch === ' ') { out.push('/'); continue; }
    for (let r = 0; r < 5; r++) {
      const c = POLYBIUS_GRID[r].indexOf(ch);
      if (c !== -1) {
        out.push(`${'.'.repeat(r + 1)} ${'.'.repeat(c + 1)}`);
        break;
      }
    }
  }
  return out.join('  ');
}

function decodeTapCode(text) {
  return String(text || '')
    .trim()
    .split(/\s{2,}|\s*\/\s*/)
    .map((group) => {
      const g = group.trim();
      if (!g) return ' ';
      const parts = g.split(/\s+/);
      if (parts.length !== 2) return '';
      const r = parts[0].length - 1;
      const c = parts[1].length - 1;
      return POLYBIUS_GRID[r]?.[c] || '';
    })
    .join('');
}

function encodePolybius(text) {
  const out = [];
  for (const ch of text.toUpperCase().replace(/J/g, 'I')) {
    if (ch === ' ') { out.push(' '); continue; }
    for (let r = 0; r < 5; r++) {
      const c = POLYBIUS_GRID[r].indexOf(ch);
      if (c !== -1) {
        out.push(`${r + 1}${c + 1}`);
        break;
      }
    }
  }
  return out.join(' ');
}

function decodePolybius(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .map((tok) => {
      if (!/^[1-5]{2}$/.test(tok)) return tok;
      return POLYBIUS_GRID[Number(tok[0]) - 1]?.[Number(tok[1]) - 1] || tok;
    })
    .join('');
}

function decodePunycodeText(text) {
  return String(text || '').replace(/xn--[a-zA-Z0-9-]+/gi, (label) => {
    try {
      const encoded = label.slice(4).toLowerCase();
      const base = 36, tMin = 1, tMax = 26, skew = 38, damp = 700, initialBias = 72;
      let n = 128, i = 0, bias = initialBias;
      const output = [];
      let basic = encoded.lastIndexOf('-');
      if (basic < 0) basic = 0;
      for (let j = 0; j < basic; j++) output.push(encoded.charCodeAt(j));
      for (let idx = basic > 0 ? basic + 1 : 0; idx < encoded.length;) {
        const oldi = i;
        let w = 1;
        for (let k = base; ; k += base) {
          if (idx >= encoded.length) throw new Error('bad');
          const c = encoded.charCodeAt(idx++);
          const digit = c >= 48 && c <= 57 ? c - 22 : c >= 97 && c <= 122 ? c - 97 : 36;
          i += digit * w;
          const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
          if (digit < t) break;
          w *= base - t;
        }
        const outLen = output.length + 1;
        let delta = i - oldi;
        delta = oldi === 0 ? Math.floor(delta / damp) : delta >> 1;
        delta += Math.floor(delta / outLen);
        let k = 0;
        for (; delta > ((base - tMin) * tMax) >> 1; k += base) delta = Math.floor(delta / (base - tMin));
        bias = Math.floor(k + ((base - tMin + 1) * delta) / (delta + skew));
        n += Math.floor(i / outLen);
        i %= outLen;
        output.splice(i++, 0, n);
      }
      return String.fromCodePoint(...output);
    } catch {
      return label;
    }
  });
}
