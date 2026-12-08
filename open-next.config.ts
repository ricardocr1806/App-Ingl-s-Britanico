// Configuração do adaptador OpenNext para publicar no Cloudflare Workers.
// O app não usa cache de páginas (os dados ficam no aparelho), então o padrão basta.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
