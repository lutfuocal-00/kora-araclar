import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';

const COMMON_PORTS = [
  { port: '21', proto: 'TCP', service: 'FTP', risk: 'Orta', note: 'Şifresiz dosya transferi; SFTP (22) tercih edin.' },
  { port: '22', proto: 'TCP', service: 'SSH / SFTP', risk: 'Düşük', note: 'Anahtar tabanlı kimlik doğrulama ve Fail2Ban önerilir.' },
  { port: '23', proto: 'TCP', service: 'Telnet', risk: 'Yüksek', note: 'Tüm trafiği açık metin iletir; kesinlikle kapatılmalıdır.' },
  { port: '25', proto: 'TCP', service: 'SMTP', risk: 'Orta', note: 'E-posta iletimi; açık relay ve SPF/DKIM kontrolü gerekir.' },
  { port: '53', proto: 'TCP/UDP', service: 'DNS', risk: 'Düşük', note: 'Zone transfer (AXFR) dış dünyaya kapalı olmalıdır.' },
  { port: '80', proto: 'TCP', service: 'HTTP', risk: 'Orta', note: 'Şifresiz web trafiği; HTTPS (443) yönlendirmesi yapılmalıdır.' },
  { port: '443', proto: 'TCP', service: 'HTTPS (TLS)', risk: 'Düşük', note: 'Şifreli web trafiği; TLS 1.2/1.3 kullanılmalıdır.' },
  { port: '445', proto: 'TCP', service: 'SMB', risk: 'Yüksek', note: 'Fidye yazılımı (ransomware) hedefidir; internete açılmamalıdır.' },
  { port: '3306', proto: 'TCP', service: 'MySQL / MariaDB', risk: 'Yüksek', note: 'Veritabanı portu yalnızca localhost veya özel ağa açık olmalıdır.' },
  { port: '3389', proto: 'TCP/UDP', service: 'RDP', risk: 'Yüksek', note: 'Uzak Masaüstü; doğrudan internete açmak yerine VPN arkasında tutun.' },
  { port: '5432', proto: 'TCP', service: 'PostgreSQL', risk: 'Yüksek', note: 'Güvenlik duvarı ile yalnızca uygulama sunucusuna izin verilmelidir.' },
  { port: '6379', proto: 'TCP', service: 'Redis', risk: 'Yüksek', note: 'Varsayılan olarak şifresizdir; dış erişime kesinlikle kapatılmalıdır.' },
  { port: '8080', proto: 'TCP', service: 'HTTP Alternatif / Proxy', risk: 'Orta', note: 'Geliştirme veya yönetim panelleri için sık kullanılır.' },
  { port: '27017', proto: 'TCP', service: 'MongoDB', risk: 'Yüksek', note: 'Kimlik doğrulama aktif edilmeli ve dış ağa kapatılmalıdır.' },
];

function ipToInt(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return null;
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function intToIp(int) {
  return [
    (int >>> 24) & 255,
    (int >>> 16) & 255,
    (int >>> 8) & 255,
    int & 255,
  ].join('.');
}

function intToBinaryDots(int) {
  return int
    .toString(2)
    .padStart(32, '0')
    .match(/.{8}/g)
    .join('.');
}

function isPrivateIp(int) {
  const b1 = (int >>> 24) & 255;
  const b2 = (int >>> 16) & 255;
  if (b1 === 10) return 'Özel Ağ (RFC 1918 · 10.0.0.0/8)';
  if (b1 === 172 && b2 >= 16 && b2 <= 31) return 'Özel Ağ (RFC 1918 · 172.16.0.0/12)';
  if (b1 === 192 && b2 === 168) return 'Özel Ağ (RFC 1918 · 192.168.0.0/16)';
  if (b1 === 127) return 'Loopback (127.0.0.0/8)';
  return 'Genel (Public) IP';
}

function calculateCidr(cidrStr) {
  const [ipPart, prefixPart] = cidrStr.trim().split('/');
  const ipInt = ipToInt(ipPart || '');
  const prefix = prefixPart === undefined ? 24 : Number(prefixPart);

  if (ipInt === null || Number.isNaN(prefix) || prefix < 0 || prefix > 32) {
    return null;
  }

  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const wildcard = (~mask) >>> 0;
  const network = (ipInt & mask) >>> 0;
  const broadcast = (network | wildcard) >>> 0;
  const totalHosts = Math.pow(2, 32 - prefix);

  let usableHosts = Math.max(0, totalHosts - 2);
  let firstHost = intToIp((network + 1) >>> 0);
  let lastHost = intToIp((broadcast - 1) >>> 0);

  if (prefix === 32) {
    usableHosts = 1;
    firstHost = intToIp(network);
    lastHost = intToIp(network);
  } else if (prefix === 31) {
    usableHosts = 2;
    firstHost = intToIp(network);
    lastHost = intToIp(broadcast);
  }

  return {
    prefix,
    network: intToIp(network),
    broadcast: intToIp(broadcast),
    mask: intToIp(mask),
    wildcard: intToIp(wildcard),
    firstHost,
    lastHost,
    totalHosts: totalHosts.toLocaleString('tr-TR'),
    usableHosts: usableHosts.toLocaleString('tr-TR'),
    scope: isPrivateIp(network),
    binaryIp: intToBinaryDots(ipInt),
    binaryMask: intToBinaryDots(mask),
  };
}

export default function SubnetPortTool() {
  const [tab, setTab] = useState('cidr'); // 'cidr' | 'ports'
  const [cidr, setCidr] = useState('192.168.1.0/24');
  const [portSearch, setPortSearch] = useState('');

  const result = useMemo(() => calculateCidr(cidr), [cidr]);

  const filteredPorts = COMMON_PORTS.filter(
    (p) =>
      p.port.includes(portSearch.trim()) ||
      p.service.toLocaleLowerCase('tr-TR').includes(portSearch.toLocaleLowerCase('tr-TR')) ||
      p.note.toLocaleLowerCase('tr-TR').includes(portSearch.toLocaleLowerCase('tr-TR'))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'cidr', label: 'CIDR & Alt Ağ Hesaplayıcı' },
          { id: 'ports', label: 'Yaygın Port & Güvenlik Rehberi' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              tab === t.id
                ? 'bg-[var(--ink-primary)] text-[var(--bg-primary)]'
                : 'border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'cidr' ? (
        <div className="space-y-5">
          <div>
            <label className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
              IPv4 ADRESİ / CIDR ÖN EKİ (ÖR. 192.168.1.0/24)
            </label>
            <input
              type="text"
              value={cidr}
              onChange={(e) => setCidr(e.target.value)}
              placeholder="192.168.1.0/24"
              className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 px-4 py-3 font-mono text-sm focus:border-[var(--ink-primary)] focus:outline-none"
            />
            <div className="mt-2.5 flex flex-wrap gap-2">
              {['192.168.1.0/24', '10.0.0.0/16', '172.16.10.0/28', '192.168.50.4/30', '8.8.8.8/32'].map(
                (preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCidr(preset)}
                    className="cursor-pointer rounded-full border border-[var(--border-subtle)] px-3 py-1 font-mono text-[11px] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    {preset}
                  </button>
                )
              )}
            </div>
          </div>

          {!result ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
              Geçerli bir IPv4 CIDR ifadesi girin (ör. 192.168.1.0/24, /0 ile /32 arası).
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { label: 'AĞ ADRESİ (NETWORK)', value: result.network },
                { label: 'BROADCAST ADRESİ', value: result.broadcast },
                { label: 'ALT AĞ MASKESİ', value: result.mask },
                { label: 'KULLANILABİLİR ARALIK', value: `${result.firstHost} – ${result.lastHost}` },
                { label: 'KULLANILABİLİR HOST', value: `${result.usableHosts} (Toplam ${result.totalHosts})` },
                { label: 'WILDCARD & TİP', value: `${result.wildcard} · ${result.scope}` },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4"
                >
                  <span className="font-mono-tech block text-[10px] text-[var(--ink-muted)]">
                    {item.label}
                  </span>
                  <div className="mt-1.5 font-mono text-sm font-semibold text-[var(--ink-primary)]">
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          {result && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/45 p-4 font-mono text-xs">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-[var(--ink-muted)]">IP (Binary):</span>
                <span>{result.binaryIp}</span>
              </div>
              <div className="mt-1.5 flex flex-wrap justify-between gap-2">
                <span className="text-[var(--ink-muted)]">Maske (Binary):</span>
                <span>{result.binaryMask}</span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={portSearch}
              onChange={(e) => setPortSearch(e.target.value)}
              placeholder="Port veya servis ara... (22, SSH, 445)"
              className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 py-2 pr-4 pl-9 text-xs focus:border-[var(--ink-primary)] focus:outline-none"
            />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 font-mono text-[10px] text-[var(--ink-muted)] uppercase">
                <tr>
                  <th className="px-4 py-3">Port</th>
                  <th className="px-4 py-3">Protokol</th>
                  <th className="px-4 py-3">Servis</th>
                  <th className="px-4 py-3">Risk</th>
                  <th className="px-4 py-3">Güvenlik Notu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredPorts.map((p) => (
                  <tr key={p.port} className="hover:bg-[var(--bg-primary)]/35">
                    <td className="px-4 py-3 font-mono font-semibold">{p.port}</td>
                    <td className="px-4 py-3 font-mono text-[var(--ink-muted)]">{p.proto}</td>
                    <td className="px-4 py-3 font-medium">{p.service}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          p.risk === 'Yüksek'
                            ? 'bg-rose-500/15 text-rose-400'
                            : p.risk === 'Orta'
                            ? 'bg-amber-500/15 text-amber-400'
                            : 'bg-emerald-500/15 text-emerald-400'
                        }`}
                      >
                        {p.risk}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[var(--ink-muted)]">{p.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
