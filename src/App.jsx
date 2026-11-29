import useStore from './store/useStore';
import RoleSelection from './components/RoleSelection';
import StudentPortfolio from './components/pages/StudentPortfolio';
import EntrepreneurPortfolio from './components/pages/EntrepreneurPortfolio';

function App() {
  const selectedRole = useStore((s) => s.selectedRole);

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
