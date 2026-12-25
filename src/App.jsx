import { Suspense, lazy } from 'react';
import useStore from './store/useStore';
import CosmicTooltip from './components/common/CosmicTooltip';

const RoleSelection = lazy(() => import('./components/RoleSelection'));
const StudentPortfolio = lazy(() => import('./components/pages/StudentPortfolio'));
const EntrepreneurPortfolio = lazy(() => import('./components/pages/EntrepreneurPortfolio'));

function App() {
  const selectedRole = useStore((s) => s.selectedRole);

  let view;
  if (!selectedRole) {
    view = <RoleSelection />;
  } else if (selectedRole === 'student') {
    view = <StudentPortfolio />;
  } else {
    view = <EntrepreneurPortfolio />;
  }

  return (
    <>
      <Suspense fallback={null}>{view}</Suspense>
      <CosmicTooltip key={selectedRole || 'home'} />
    </>
  );
}

export default App;
