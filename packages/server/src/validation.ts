/**
 * Validação de entrada de funcionário
 * Usada por POST e PUT
 */

import { validateCustomContractConfig, MAX_EMPLOYEES } from '@escalona/rules-engine';

type ServerContractType = '5x2' | '6x1' | '12x36' | 'personalizado';

export type ValidationResult =
  | { valid: false; status: number; message: string }
  | { valid: true };

type EmployeeInput = {
  name?: string;
  contractType?: string;
  dailyHours?: number | null | undefined;
  daysOffPerWeek?: number | null | undefined;
  color?: string;
  isUpdate?: boolean; // For PUT: indicates this is an update
  existingContractType?: string; // For PUT: track if switching from personalizado
  hasContractChanges?: boolean; // For PUT: whether contractType/dailyHours/daysOffPerWeek changed
};

type ExistingEmployee = {
  id: string;
  name: string;
  contractType: string;
  dailyHours: number | null;
  daysOffPerWeek: number | null;
};

type ValidateEmployeeOptions = {
  activeEmployees: ExistingEmployee[]; // Active employees (excluding the one being updated)
  today: string;
  MAX_EMPLOYEES: number;
};

/**
 * Validates employee input data
 * - 400 for invalid format (malformed JSON, name not a string, invalid color, invalid contract type)
 * - 422 for rule violations (custom contract validation)
 * - 409 for conflicts (duplicate name, max employees limit)
 */
export function validateEmployeeInput(
  registroFinal: EmployeeInput,
  options: ValidateEmployeeOptions
): ValidationResult {
  const { name, contractType, dailyHours, daysOffPerWeek, color, isUpdate = false, existingContractType, hasContractChanges } = registroFinal;
  const { activeEmployees, today, MAX_EMPLOYEES } = options;

  // Validate name - must be a non-empty string (not number, null, object, etc.)
  if (name === undefined) {
    if (!isUpdate) {
      return { valid: false, status: 400, message: 'Nome é obrigatório' };
    }
    // In PUT, name can be undefined (no change)
  } else if (name === null || typeof name !== 'string') {
    // name que não seja texto (número, null, objeto) = 400
    return { valid: false, status: 400, message: 'Nome deve ser texto' };
  } else {
    const trimmedName = name.trim();
    if (trimmedName !== name) {
      return { valid: false, status: 400, message: 'Nome não pode ter espaços nas pontas' };
    }
    if (trimmedName.length < 1 || trimmedName.length > 60) {
      return { valid: false, status: 400, message: 'Nome deve ter entre 1 e 60 caracteres' };
    }
  }

  // Validate color if provided (400 for invalid format)
  if (color !== undefined && color !== null) {
    const colorRegex = /^#[0-9A-Fa-f]{6}$/;
    if (!colorRegex.test(color)) {
      return { valid: false, status: 400, message: 'Cor deve estar no formato #RRGGBB' };
    }
  }

  // Validate contractType (400 for invalid)
  const validContractTypes: ServerContractType[] = ['5x2', '6x1', '12x36', 'personalizado'];
  if (!contractType || !validContractTypes.includes(contractType as ServerContractType)) {
    return { valid: false, status: 400, message: 'Modelo de contrato deve ser 5x2, 6x1, 12x36 ou personalizado' };
  }

  // Validate dailyHours and daysOffPerWeek based on contractType
  if (contractType === 'personalizado') {
    // dailyHours: must be defined, not null, a positive number up to 24
    if (dailyHours === undefined || dailyHours === null || typeof dailyHours !== 'number' || dailyHours <= 0 || dailyHours > 24) {
      return { valid: false, status: 400, message: 'Horas por dia devem ser maiores que 0 e até 24' };
    }
    // daysOffPerWeek: must be defined, not null, an integer from 0 to 6
    if (daysOffPerWeek === undefined || daysOffPerWeek === null || typeof daysOffPerWeek !== 'number' || !Number.isInteger(daysOffPerWeek) || daysOffPerWeek < 0 || daysOffPerWeek > 6) {
      return { valid: false, status: 400, message: 'Dias de folga devem ser um número inteiro de 0 a 6' };
    }
    // Validate weekly rest using rules-engine (422 for rule violation)
    // Only validate if there are contract changes, or if it's a POST (not an update)
    if (!isUpdate || hasContractChanges) {
      const validation = validateCustomContractConfig(daysOffPerWeek, today);
      if (!validation.valid) {
        return { valid: false, status: 422, message: validation.message! };
      }
    }
  } else {
    // Non-personalizado models: dailyHours/daysOffPerWeek with any non-null/undefined value = 400
    // Any value present (number, string, object, etc.) that is not undefined or null = 400
    // Need to check if key exists in the original request
    if (registroFinal.dailyHours !== undefined && registroFinal.dailyHours !== null) {
      return { valid: false, status: 400, message: `Modelo de contrato ${contractType} não aceita dailyHours` };
    }
    if (registroFinal.daysOffPerWeek !== undefined && registroFinal.daysOffPerWeek !== null) {
      return { valid: false, status: 400, message: `Modelo de contrato ${contractType} não aceita daysOffPerWeek` };
    }
  }

  // Conflict checks (409): duplicate name or max employees limit
  // Note: MAX_EMPLOYEES limit only applies to POST, not PUT
  if (!isUpdate) {
    const nameToCheck = name ?? '';
    const trimmedName = nameToCheck.trim();

    // Check for duplicate name (case insensitive)
    if (trimmedName && activeEmployees.find(e => e.name.toLowerCase() === trimmedName.toLowerCase())) {
      return { valid: false, status: 409, message: `Já existe funcionário com nome "${trimmedName}"` };
    }

    // Check max employees limit
    if (activeEmployees.length >= MAX_EMPLOYEES) {
      return { valid: false, status: 409, message: `Limite máximo de ${MAX_EMPLOYEES} funcionários ativos` };
    }
  }

  return { valid: true };
}