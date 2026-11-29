import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { EmptyState } from '@/components/patients/empty-state';
import { PatientCard } from '@/components/patients/patient-card';
import { usePatients } from '@/hooks/use-patients';
import type { PatientListItem } from '@/types/patient';

import { HomeList } from './home-list';

export function PatientsTab() {
  const [search, setSearch] = useState('');
  const { patients, total, loading, error, searching } = usePatients(search);

  const openPatient = useCallback((id: string) => {
    router.push({ pathname: '/pacientes/[id]', params: { id } });
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: PatientListItem }) => <PatientCard patient={item} onPress={openPatient} />,
    [openPatient],
  );

  return (
    <HomeList
      search={search}
      onSearch={setSearch}
      searchPlaceholder="Pesquisar paciente pelo nome"
      title={total === 1 ? 'Pacientes (1)' : `Pacientes (${total})`}
      items={patients}
      renderItem={renderItem}
      loading={loading}
      error={error}
      empty={
        searching ? (
          <EmptyState
            icon="search"
            title="Nenhum paciente encontrado"
            message="Confira a grafia do nome ou pesquise por outra parte dele."
          />
        ) : (
          <EmptyState
            icon="group"
            title="Nenhum paciente cadastrado"
            message="Cadastre o primeiro paciente tocando no botão abaixo."
          />
        )
      }
      actionTitle="Cadastrar novo paciente"
      onAction={() => router.push('/pacientes/novo')}
    />
  );
}
