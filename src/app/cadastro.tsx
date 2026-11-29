import { useState } from 'react';

import { BrandHeader } from '@/components/brand-header';
import { Button, ErrorText, FormScreen, errorMessage } from '@/components/form';
import { ProfessionalFormFields } from '@/components/professionals/professional-form-fields';
import { ThemedText } from '@/components/themed-text';
import { useVault } from '@/security/vault-context';
import {
  EMPTY_PROFESSIONAL_FORM,
  validateProfessionalForm,
  type ProfessionalFormErrors,
  type ProfessionalFormValues,
} from '@/validation/professional';

/** Primeiro acesso: cadastro do primeiro profissional e criação do banco criptografado. */
export default function CadastroScreen() {
  const { registerFirstAccount } = useVault();
  const [values, setValues] = useState<ProfessionalFormValues>(EMPTY_PROFESSIONAL_FORM);
  const [errors, setErrors] = useState<ProfessionalFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (submitting) return;
    setFormError(null);
    const result = validateProfessionalForm(values, []);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setSubmitting(true);
    try {
      await registerFirstAccount(result.data);
    } catch (error) {
      setFormError(errorMessage(error));
      setSubmitting(false);
    }
  }

  return (
    <FormScreen>
      <BrandHeader />
      <ThemedText type="subtitle">Primeiro acesso</ThemedText>
      <ThemedText themeColor="textSecondary">
        Cadastre o primeiro profissional da equipe. Depois, dentro do app, é possível cadastrar os
        demais. Os dados ficam somente neste aparelho, criptografados.
      </ThemedText>

      <ProfessionalFormFields
        values={values}
        errors={errors}
        onChange={(next, changed) => {
          setValues(next);
          if (errors[changed]) setErrors((e) => ({ ...e, [changed]: undefined }));
        }}
        onSubmitLast={handleSubmit}
      />

      <ThemedText type="small" themeColor="textSecondary">
        Importante: não existe servidor. Se você esquecer a senha, só será possível recuperar o
        acesso com o código de recuperação exibido no próximo passo.
      </ThemedText>

      {formError ? <ErrorText>{formError}</ErrorText> : null}
      <Button title="Cadastrar" onPress={handleSubmit} loading={submitting} />
    </FormScreen>
  );
}
