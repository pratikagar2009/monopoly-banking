import { AppBar } from '../../components/AppBar';
import { JoinTable } from './JoinTable';
import { RecentTables } from './RecentTables';
import { StartTable } from './StartTable';

export function Lobby() {
  return (
    <>
      <AppBar />
      <main id="main" className="wrap-page">
        <h1 className="page-title">Your tables</h1>
        <div className="lobby">
          <StartTable />
          <div className="col gap-lg">
            <JoinTable />
            <RecentTables />
          </div>
        </div>
      </main>
    </>
  );
}
