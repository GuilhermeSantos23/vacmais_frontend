import { apiRequest, ApiError } from './apiClient';
import { ENDPOINTS } from './endpoints';
import type { Patient } from '../types/patient';
import type { SensitiveCondition } from '../types/vaccine';
import { calculateAge } from '../utils/ageRules';
import { formatAnyDate } from '../utils/formatDate';
import { maskCPF } from '../utils/masks';

export type CitizenSearchResult =
  | { status: 'found'; patient: Patient }
  | { status: 'not-found' }
  | { status: 'birth-date-mismatch' };

type AnyObj = Record<string, unknown>;

function str(obj: AnyObj, ...keys: string[]): string {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  }
  return '';
}

function numOrUndefined(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const n = Number(val);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function mapCitizenResponse(payload: AnyObj, cpfDigits: string, fallbackBirthDate: string): Patient {
  const citizen = (
    payload.cidadao && typeof payload.cidadao === 'object'
      ? payload.cidadao
      : payload
  ) as AnyObj;

  const rawBirth = str(citizen, 'data_nascimento', 'birthDate') || fallbackBirthDate;
  const formattedBirth = formatAnyDate(rawBirth) || fallbackBirthDate;
  const age =
    typeof citizen.idade === 'number' && Number.isFinite(citizen.idade)
      ? citizen.idade
      : calculateAge(rawBirth);

  const hasCaderneta = Boolean(
    payload.possui_caderneta ??
      citizen.possui_caderneta ??
      payload.has_caderneta ??
      citizen.has_caderneta ??
      payload.caderneta_id ??
      citizen.caderneta_id,
  );

  const rawCondition = str(citizen, 'condicao_sensivel', 'condicaoSensivel');

  return {
    id: numOrUndefined(citizen.id ?? citizen.cidadao_id ?? payload.cidadao_id),
    tokenValidacao: str(payload, 'token_validacao') || str(citizen, 'token_validacao') || undefined,
    cpfDigits,
    cpfFormatted: maskCPF(cpfDigits),
    name: str(citizen, 'nome', 'nome_completo', 'name') || 'Cidadão',
    birthDate: formattedBirth,
    age,
    hasCaderneta,
    sensitiveCondition: (rawCondition || undefined) as SensitiveCondition | undefined,
    susCard: str(citizen, 'cartao_sus', 'cns', 'sus_card') || undefined,
    motherName: str(citizen, 'nome_mae', 'mother_name') || undefined,
    fatherName: str(citizen, 'nome_pai', 'father_name') || undefined,
    email: str(citizen, 'email') || undefined,
    gender: str(citizen, 'genero', 'sexo', 'gender') || undefined,
  };
}

/**
 * Identificação do cidadão por CPF e data de nascimento (AAAA-MM-DD)
 * via POST /cidadaos/pesquisa.
 */
export async function searchCitizen(cpf: string, birthDate: string): Promise<CitizenSearchResult> {
  const digits = cpf.replace(/\D/g, '');
  try {
    const raw = await apiRequest<AnyObj>(ENDPOINTS.citizens.validateSearch, {
      method: 'POST',
      body: { cpf: digits, data_nascimento: birthDate },
    });

    const situacao = str(raw, 'situacao', 'status').toLowerCase();
    if (situacao.includes('nao_encontrado') || situacao === 'not_found') {
      return { status: 'not-found' };
    }
    if (situacao.includes('divergen') || situacao.includes('mismatch')) {
      return { status: 'birth-date-mismatch' };
    }

    return {
      status: 'found',
      patient: mapCitizenResponse(raw, digits, birthDate),
    };
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 404) return { status: 'not-found' };
      const msg = err.message.toLowerCase();
      if (msg.includes('nascimento') || msg.includes('divergen')) {
        return { status: 'birth-date-mismatch' };
      }
      if (msg.includes('não encontrado') || msg.includes('nao encontrado')) {
        return { status: 'not-found' };
      }
    }
    throw err;
  }
}
