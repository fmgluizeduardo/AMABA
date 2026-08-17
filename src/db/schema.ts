import { pgTable, uuid, text, timestamp, boolean } from "drizzle-orm/pg-core";

export const associados = pgTable("associados", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  cpf: text("cpf").notNull().unique(),
  veiculo: text("veiculo").notNull(),
  placa: text("placa").notNull().unique(),
  status: text("status").default("ativo").notNull(), // "ativo" | "inativo"
  telefone: text("telefone"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Associado = typeof associados.$inferSelect;
export type NovoAssociado = typeof associados.$inferInsert;

export const administradores = pgTable("administradores", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  cpf: text("cpf").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  status: text("status").default("ativo").notNull(),
  isSuperAdmin: boolean("is_super_admin").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Administrador = typeof administradores.$inferSelect;
export type NovoAdministrador = typeof administradores.$inferInsert;
