import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
export const content = sqliteTable("content", {
  id: text("id").primaryKey(),
  kind: text("kind", {enum:["gallery","blog","document"]}).notNull(),
  title: text("title").notNull(),
  category: text("category").notNull().default(""),
  summary: text("summary").notNull().default(""),
  body: text("body").notNull().default(""),
  alt: text("alt").notNull().default(""),
  asset: text("asset").notNull().default(""),
  mime: text("mime").notNull().default(""),
  filename: text("filename").notNull().default(""),
  size: integer("size").notNull().default(0),
  status: text("status",{enum:["draft","published","private"]}).notNull().default("draft"),
  created: text("created").notNull(),
  updated: text("updated").notNull(),
}, t=>[index("content_public_idx").on(t.kind,t.status,t.created)]);
export const enquiries = sqliteTable("enquiries",{
  id:text("id").primaryKey(),
  name:text("name").notNull(),
  email:text("email").notNull(),
  topic:text("topic").notNull(),
  message:text("message").notNull(),
  status:text("status",{enum:["new","addressed"]}).notNull().default("new"),
  created:text("created").notNull(),
},t=>[index("enquiries_created_idx").on(t.created)]);
