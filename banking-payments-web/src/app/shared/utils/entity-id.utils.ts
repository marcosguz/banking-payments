import { EntityId } from '../../core/models/entity-id.model';

const POSITIVE_INTEGER = /^[1-9]\d*$/;

export function isEntityId(value: unknown): value is EntityId {
  return typeof value === 'string' && POSITIVE_INTEGER.test(value);
}

export function toEntityId(value: string | null | undefined): EntityId | null {
  return isEntityId(value) ? value : null;
}
