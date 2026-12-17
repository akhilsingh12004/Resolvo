import { useEffect, useState } from 'react';
import { getHealth } from './services/health.js';
import './App.css';

function App() {
  const [health, setHealth] = useState(null);
  const [backendReachable, setBackendReachable] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    getHealth(controller.signal)
      .then((result) => {
        setHealth(result.data);
        setBackendReachable(true);
        if (!result.success) setError(result.message);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setBackendReachable(false);
          setError('Unable to connect to the backend.');
        }
      });

    return () => controller.abort();
  }, []);

  return (
    <main className="health-check">
      <h1>Resolvo</h1>
      <h2>
        {backendReachable === null
          ? 'Checking backend connection...'
          : backendReachable
            ? 'Backend is reachable'
            : 'Backend is unavailable'}
      </h2>
      {health && <p>Database: {health.database}</p>}
      {error && <p role="status">{error}</p>}
    </main>
  );
}

export default App;
