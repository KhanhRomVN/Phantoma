import { useCallback, useState } from 'react';
import WelcomeScreen from './pages/welcome';
import MainLayout from './layouts/MainLayout';
import ZoomOverlayBar from './components/common/ZoomOverlayBar';

function App() {
  const [showWelcome, setShowWelcome] = useState(true);
  const handleWelcomeDone = useCallback(() => setShowWelcome(false), []);

  return (
    <>
      <MainLayout />
      <ZoomOverlayBar />
      {showWelcome && <WelcomeScreen onDone={handleWelcomeDone} />}
    </>
  );
}

export default App;
