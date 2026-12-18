import Spinner from './Spinner.jsx';

export default function FullPageLoader() {
  return (
    <div className="full-page-center">
      <Spinner label="Loading DevPulse" />
    </div>
  );
}
