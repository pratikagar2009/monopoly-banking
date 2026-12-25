import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** Renders the player's pay code as a scannable QR. */
export function QrCode({ value, size = 190 }: { value: string; size?: number }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(value, { margin: 1, width: size * 2, color: { dark: '#0a0a0aff', light: '#ffffffff' } })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => setDataUrl(null));
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!dataUrl) {
    return <div className="qr-frame" style={{ width: size, height: size }} />;
  }
  return (
    <div className="qr-frame">
      <img src={dataUrl} alt={`QR code for pay code ${value}`} style={{ width: size, height: size }} />
    </div>
  );
}
