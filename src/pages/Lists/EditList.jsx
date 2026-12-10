import { Link, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import NewList from './NewList';
import { useListDetails } from './useListDetails';

export default function EditList() {
  const { id, groupId } = useParams();
  let path;
  let backPath = '/lists';
  let deniedMessage = 'lists.ownerOnly';
  if (groupId) {
    backPath = `/groups/${groupId}`;
    path = `${backPath}/lists/${id}`;
    deniedMessage = 'lists.groupAdminOnly';
  }
  const { t, i18n } = useTranslation();
  const result = useListDetails(id, path);

  let status;
  if (!result) {
    status = <p role="status">{t('lists.detailLoading')}</p>;
  } else if (result.error) {
    status = <p role="alert">{result.error}</p>;
  } else if (!result.list.is_owner) {
    status = <p role="alert">{t(deniedMessage)}</p>;
  } else {
    return <NewList list={result.list} />;
  }

  return (
    <div className="lists-page new-list-page" lang={i18n.resolvedLanguage || 'fi'}>
      <h1>{t('newList.editTitle')}</h1>
      {status}
      <Link to={backPath}>← {t('lists.backToLists')}</Link>
    </div>
  );
}
