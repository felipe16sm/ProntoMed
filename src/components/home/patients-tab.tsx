import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { EmptyState } from '@/components/patients/empty-state';
import { PatientCard } from '@/components/patients/patient-card';
import { ProfessionalFilter } from '@/components/professionals/professional-filter';
import { usePatients } from '@/hooks/use-patients';
import { useProfessionals } from '@/hooks/use-professionals';
import { useCurrentAccount } from '@/security/vault-context';
import type { PatientListItem } from '@/types/patient';

import { HomeList } from './home-list';

export function PatientsTab() {
  const account = useCurrentAccount();
  const [search, setSearch] = useState('');
  // null = todos; senão, só pacientes cadastrados ou atendidos pelo profissional.
  const [professionalId, setProfessionalId] = useState<string | null>(null);
  const { professionals } = useProfessionals();
  const { patients, total, loading, error, searching } = usePatients(search, professionalId);
  const filtered = searching || professionalId !== null;

  const openPatient = useCallback((id: string) => {
    router.push({ pathname: '/pacientes/[id]', params: { id } });
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: PatientListItem }) => <PatientCard patient={item} onPress={openPatient} />,
    [openPatient],
  );

  const count = filtered ? patients.length : total;
  const ofWhom =
    professionalId === null
      ? ''
      : professionalId === account.id
        ? ' (seus)'
        : ` de ${professionals.find((p) => p.id === professionalId)?.name.split(' ')[0] ?? ''}`;

  return (
    <HomeList
      search={search}
      onSearch={setSearch}
      searchPlaceholder="Pesquisar paciente pelo nome"
      filters={
        professionals.length > 1 ? (
          <ProfessionalFilter
            professionals={professionals}
            currentId={account.id}
            value={professionalId}
            onChange={setProfessionalId}
          />
        ) : undefined
      }
      title={`Pacientes${ofWhom} (${count})`}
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
        ) : professionalId !== null ? (
          <EmptyState
            icon="group"
            title="Nenhum paciente deste profissional"
            message="Aparecem aqui os pacientes que o profissional cadastrou ou atendeu. Toque em “Todos” para ver a lista completa."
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
