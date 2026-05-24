-- Create shadow database for Prisma migrations
CREATE DATABASE quotemate_shadow OWNER quotemate;

-- Useful extensions
\c quotemate
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "citext";
