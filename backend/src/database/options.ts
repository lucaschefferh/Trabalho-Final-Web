import type { DataSourceOptions } from 'typeorm';
import { ENTITIES } from '../models/index.js';
import { MIGRATIONS } from './migrations/index.js';

export const databaseOptions = (url: string) =>
  ({
    type: 'postgres',
    url,
    entities: ENTITIES,
    migrations: MIGRATIONS,
    // Nunca synchronize: o schema vem de migrations (PRD §8).
    synchronize: false,
  }) satisfies DataSourceOptions;
