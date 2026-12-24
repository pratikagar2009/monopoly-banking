import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';

const ELEMENT_ID = 'bankers-table-scanner';

/**
 * Camera scanner for another player's QR. Needs https (or localhost) for camera access,
 * so on a phone over plain Wi-Fi we say why rather than failing silently.
 *
 * Everything here is wrapped: the library throws synchronously if its mount element has
 * gone (which React's development double-mount can cause), and an uncaught throw from an
 * effect takes the whole page down with it.
 */
export function QrScanner({ onResult, onClose }: { onResult: (text: string) => void; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const handledRef = useRef(false);

  useEffect(() => {
    let scanner: Html5Qrcode | null = null;
    let stopped = false;
    handledRef.current = false;

    if (!document.getElementById(ELEMENT_ID)) {
      setError('The camera view could not be opened. Type the four-character pay code instead.');
      return;
    }

    try {
      scanner = new Html5Qrcode(ELEMENT_ID, { verbose: false });
    } catch {
      setError('The camera could not start here. Type the four-character pay code instead.');
      return;
    }

    scanner
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decoded) => {
          if (handledRef.current) return;
          handledRef.current = true;
          onResult(decoded.trim());
        },
        () => {
          /* per-frame decode misses are normal */
        },
      )
      .catch((e: unknown) => {
        if (stopped) return;
        setError(
          e instanceof Error && e.name === 'NotAllowedError'
            ? 'Camera access was blocked. Allow the camera, or type the pay code instead.'
            : 'No camera available here. Type the four-character pay code instead.',
        );
      });

    return () => {
      stopped = true;
      const active = scanner;
      if (!active) return;
      Promise.resolve()
        .then(() => active.stop())
        .then(() => active.clear())
        .catch(() => undefined);
    };
  }, [onResult]);

  return (
    <div className="col">
      <div id={ELEMENT_ID} className="scanner-box" />
      {error && (
        <div className="banner error" role="alert">
          {error}
        </div>
      )}
      <button className="btn ghost wide" type="button" onClick={onClose}>
        Stop scanning
      </button>
    </div>
  );
}
