import { Column, PrimaryColumn } from 'typeorm';

// Atalhos para os tipos de coluna usados nos modelos.
export const id = () => PrimaryColumn({ type: 'varchar', length: 40 });
export const ref = () => Column({ type: 'varchar', length: 40 });
export const refOpt = () =>
  Column({ type: 'varchar', length: 40, nullable: true });
export const timestamp = () => Column({ type: 'timestamptz' });
export const timestampOpt = () =>
  Column({ type: 'timestamptz', nullable: true });
export const text = () => Column({ type: 'text' });
export const textOpt = () => Column({ type: 'text', nullable: true });
export const int = () => Column({ type: 'int' });
export const bool = (value: boolean) =>
  Column({ type: 'boolean', default: value });
