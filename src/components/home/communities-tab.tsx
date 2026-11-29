import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { CommunityCard } from '@/components/communities/community-card';
import { EmptyState } from '@/components/patients/empty-state';
import { useCommunities } from '@/hooks/use-communities';
import type { CommunitySummary } from '@/types/community';

import { HomeList } from './home-list';

export function CommunitiesTab() {
  const [search, setSearch] = useState('');
  const { communities, loading, error, searching } = useCommunities(search);

  const openCommunity = useCallback((id: string) => {
    router.push({ pathname: '/comunidades/[id]', params: { id } });
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: CommunitySummary }) => <CommunityCard community={item} onPress={openCommunity} />,
    [openCommunity],
  );

  return (
    <HomeList
      search={search}
      onSearch={setSearch}
      searchPlaceholder="Pesquisar comunidade pelo nome"
      title={searching ? 'Comunidades' : `Comunidades (${communities.length})`}
      items={communities}
      renderItem={renderItem}
      loading={loading}
      error={error}
      empty={
        searching ? (
          <EmptyState
            icon="search"
            title="Nenhuma comunidade encontrada"
            message="Confira a grafia ou pesquise por outra parte do nome."
          />
        ) : (
          <EmptyState
            icon="community"
            title="Nenhuma comunidade cadastrada"
            message="Cadastre as comunidades (regiões de atendimento) tocando no botão abaixo."
          />
        )
      }
      actionTitle="Cadastrar comunidade"
      onAction={() => router.push('/comunidades/nova')}
    />
  );
}
