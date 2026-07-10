import { OfflineIndicator } from './components/OfflineIndicator';
import { ErrorBoundary } from './components/ErrorBoundary';
import Home from './pages/Home';

function App() {
  return (
    <ErrorBoundary>
      <OfflineIndicator />
      <Home />
    </ErrorBoundary>
  );
}

export default App;
