import { sqliteTable, text, integer, primaryKey } from 'drizzle-orm/sqlite-core';
export const workbooks = sqliteTable('user_workbooks', {
  userId: text('user_id').primaryKey(),
  content: text('content').notNull(),
  revision: integer('revision').notNull(),
  updatedAt: text('updated_at').notNull(),
});
export const history = sqliteTable('workbook_history', {
  userId: text('user_id').notNull(),
  revision: integer('revision').notNull(),
  content: text('content').notNull(),
  updatedAt: text('updated_at').notNull(),
}, table => [primaryKey({columns:[table.userId,table.revision]})]);
