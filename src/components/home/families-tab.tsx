import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { FamilyCard } from '@/components/families/family-card';
import { EmptyState } from '@/components/patients/empty-state';
import { useFamilies } from '@/hooks/use-families';
import type { FamilySummary } from '@/types/family';

import { HomeList } from './home-list';

export function FamiliesTab() {
  const [search, setSearch] = useState('');
  const { families, loading, error, searching } = useFamilies(search);

  const openFamily = useCallback((id: string) => {
    router.push({ pathname: '/familias/[id]', params: { id } });
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: FamilySummary }) => <FamilyCard family={item} onPress={openFamily} />,
    [openFamily],
  );

  return (
    <HomeList
      search={search}
      onSearch={setSearch}
      searchPlaceholder="Pesquisar por identificador ou comunidade"
      title={searching ? 'Famílias' : `Famílias (${families.length})`}
      items={families}
      renderItem={renderItem}
      loading={loading}
      error={error}
      empty={
        searching ? (
          <EmptyState
            icon="search"
            title="Nenhuma família encontrada"
            message="Pesquise pelo identificador da família ou pelo nome da comunidade."
          />
        ) : (
          <EmptyState
            icon="home"
            title="Nenhuma família cadastrada"
            message="Cadastre a primeira família tocando no botão abaixo."
          />
        )
      }
      actionTitle="Cadastrar família"
      onAction={() => router.push('/familias/nova')}
    />
  );
}
