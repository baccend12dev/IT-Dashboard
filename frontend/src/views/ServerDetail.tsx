import { Link, useParams } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import type { Server } from '../types/models';
import { AllDocumentations } from './AllDocumentations';

export function ServerDetail() {
  const { serverId } = useParams({ from: '/dashboard/servers/$serverId' });
  const { data: server, isLoading } = useQuery<Server>({
    queryKey: ['server', serverId],
    queryFn: async () => (await api.get(`/api/servers/${serverId}`)).data,
  });

  if (isLoading) return <p>Memuat server…</p>;
  if (!server) return <p>Server tidak dapat dimuat. <Link to="/dashboard/servers">Kembali ke Servers</Link></p>;
  return (
    <>
      <Link to="/dashboard/servers">← Servers</Link>
      <header className="card" style={{ margin: '12px 0 24px' }}>
        <h1>{server.name}</h1>
        <p>IP: {server.ip} · OS: {server.os} · Lokasi: {server.location}</p>
      </header>
      <AllDocumentations key={server.id} server={server} />
    </>
  );
}
