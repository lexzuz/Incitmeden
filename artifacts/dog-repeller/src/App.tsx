import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { OfflineIndicator } from './components/OfflineIndicator';
import Home from './pages/Home';

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <OfflineIndicator />
      <Home />
    </QueryClientProvider>
  );
}

export default App;
