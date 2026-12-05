import 'reflect-metadata';
import 'dotenv/config';
import { DataSource } from 'typeorm';
import { validateDatabaseUrl } from '../environment';
import { databaseOptions } from './database-options';

export default new DataSource(
  databaseOptions(validateDatabaseUrl(process.env.DATABASE_URL)),
);
