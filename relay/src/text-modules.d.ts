// (the D1 migrations, imported as text: wrangler.jsonc's "rules", src/migrations.ts)
declare module "*.sql" {
  const text: string;
  export default text;
}
