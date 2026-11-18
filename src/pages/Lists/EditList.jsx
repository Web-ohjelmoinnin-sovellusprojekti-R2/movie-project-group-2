import { Link, useParams } from 'react-router';
import NewList from './NewList';
import { useListDetails } from './useListDetails';

export default function EditList() {
  const { id } = useParams();
  const result = useListDetails(id);

  let status;
  if (!result) {
    status = <p role="status">Ladataan listaa...</p>;
  } else if (result.error) {
    status = <p role="alert">{result.error}</p>;
  } else if (!result.list.is_owner) {
    status = <p role="alert">Vain listan omistaja voi muokata tai poistaa listan.</p>;
  } else {
    return <NewList list={result.list} />;
  }

  return (
    <div className="lists-page new-list-page" lang="fi">
      <h1>Muokkaa lista</h1>
      {status}
      <Link to="/lists">← Takaisin listoihin</Link>
    </div>
  );
}
