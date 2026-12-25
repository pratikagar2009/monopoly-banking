import { QrCode } from '../../components/QrCode';

/** What to show someone so they can pay you. */
export function ReceivePanel({ payCode, onPayInstead }: { payCode: string; onPayInstead: () => void }) {
  return (
    <section className="col gap-lg receive fade-in">
      <h2 className="page-title">Get paid</h2>
      <p className="muted">Let them scan this, or read them the code.</p>
      <QrCode value={payCode} />
      <p className="paycode mono">{payCode}</p>
      <button className="btn quiet" type="button" onClick={onPayInstead}>
        Pay someone instead
      </button>
    </section>
  );
}
