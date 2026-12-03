import { Navigate } from 'react-router-dom';
import useStorefront from '../../core/hooks/useStorefront';

export default function CatalogPage() {
  const { pathFor } = useStorefront();
  return <Navigate replace to={pathFor('services')} />;
}
