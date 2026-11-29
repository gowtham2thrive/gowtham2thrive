import { useEffect } from 'react';
import useStore from './store/useStore';
import { detectDeviceTier } from './hooks/useDeviceDetect';
import RoleSelection from './components/RoleSelection';
import StudentPortfolio from './components/pages/StudentPortfolio';
import EntrepreneurPortfolio from './components/pages/EntrepreneurPortfolio';

function App() {
  const selectedRole = useStore((s) => s.selectedRole);
  const setDeviceTier = useStore((s) => s.setDeviceTier);

  useEffect(() => {
    setDeviceTier(detectDeviceTier());
  }, [setDeviceTier]);

  if (!selectedRole) {
    return <RoleSelection />;
  }

  return selectedRole === 'student' ? (
    <StudentPortfolio />
  ) : (
    <EntrepreneurPortfolio />
  );
}

export default App;
