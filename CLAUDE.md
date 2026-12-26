# Diário do Rufis
Site estático, sem build. Repositório público: nunca colocar dados, emails, contactos ou chaves secretas.
Base de dados: Supabase `ohqfdynzszoqowqwjiux` (tabelas members, log, config, camara; bucket privado fotos; RLS por `private.is_member()`).
A app só regista e mostra; nunca sugere doses.
Em cada publicação, mudar o `?v=` de todos os ficheiros em index.html (os iPhones guardam cópias).

| Módulo | Ficheiro |
|---|---|
| Estrutura e login | index.html |
| Aspeto | app.css |
| Ecrãs e formulários | app.js |
| Separador Câmara | camara.js |
| PDF para o vet | pdf.js |
| Dados e sessão | store.js |
| URL e chave publishable | config.js |
| Ícones e instalação | manifest.webmanifest, icons/ |
