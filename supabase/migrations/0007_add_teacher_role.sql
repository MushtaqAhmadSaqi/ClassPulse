-- ClassPulse Migration 0007: Add 'teacher' title to user_role enum.
-- Must run outside an explicit multi-statement enum-consumer transaction so
-- PostgreSQL commits the new enum label before 0008 references it in policies/functions.

ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'teacher';
