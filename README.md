# Finanças Pessoais

App de controle financeiro pessoal que roda no navegador e salva uma cópia dos dados na sua conta do Google Drive. Não precisa de instalação, build ou banco de dados: os dados ficam no navegador e o backup é um único arquivo JSON no Drive.

## Recursos

- Receitas e despesas com data, valor, categoria e observações
- Categorias personalizáveis (nome, emoji e cor)
- Orçamento total e por categoria, com barras de progresso
- Visão geral com saldo do mês, saldo acumulado, taxa de poupança e gráficos
- Relatórios por categoria, evolução de 12 meses e resumo anual
- Busca, filtros e exportação CSV
- Backup/restauração em JSON
- Sincronização automática com o Google Drive (opcional)
- Tema claro, escuro ou automático
- Layout responsivo (desktop e celular)

## Como abrir

1. Dê dois cliques em **`iniciar.bat`**.
2. O app abre em `http://localhost:8080`.
3. Mantenha a janela do servidor aberta enquanto usa o app.

O `iniciar.bat` chama o `servidor.ps1`, um servidor local em PowerShell que não exige instalação nem permissões de administrador. Se o PowerShell estiver bloqueado na sua máquina, use qualquer servidor estático na pasta do projeto, por exemplo:

```bat
py -m http.server 8080
```

ou

```bat
npx serve -l 8080
```

> **Importante:** abra por `http://localhost:8080`, não com duplo clique no `index.html`. O login do Google não funciona em páginas abertas como `file://`.

## Configurar o Google Drive

A sincronização usa OAuth do Google com o escopo `drive.file`, que dá acesso apenas aos arquivos criados pelo próprio app. Você precisa criar um Client ID gratuito no Google Cloud:

1. Acesse <https://console.cloud.google.com/> e crie um projeto (ex.: `Financas Pessoais`).
2. Em **APIs e serviços → Biblioteca**, procure e ative a **Google Drive API**.
3. Em **APIs e serviços → Tela de consentimento OAuth**:
   - escolha **Externo** (ou Interno, se usar Google Workspace);
   - preencha nome do app, e-mail de suporte e e-mail do desenvolvedor;
   - adicione o escopo `https://www.googleapis.com/auth/drive.file`;
   - em **Usuários de teste**, adicione a conta Google que você vai usar.
4. Em **APIs e serviços → Credenciais → Criar credenciais → ID do cliente OAuth**:
   - tipo: **Aplicativo da Web**;
   - em **Origens JavaScript autorizadas**, adicione exatamente `http://localhost:8080`.
5. Copie o **Client ID** (termina com `.apps.googleusercontent.com`).
6. No app, abra **Configurações → Google Drive**, cole o Client ID, clique em **Salvar Client ID** e depois em **Conectar ao Drive**.
7. Autorize a conta na janela do Google. O app cria o arquivo `financas-pessoais.json` no seu Drive.

O Client ID não é uma senha; ele pode ficar salvo no navegador. O token de acesso fica apenas em memória e expira em cerca de 1 hora; o app renova a sessão ou pede para reconectar.

### Se o app estiver em modo de teste

Enquanto a tela de consentimento estiver em **Teste**, só as contas adicionadas em **Usuários de teste** conseguem entrar. Para uso pessoal isso é suficiente. Se o Google pedir autorização novamente após alguns dias, clique em **Conectar** outra vez.

### Problemas comuns

- **`Erro 403: access_denied`**: a conta usada não está na lista de usuários de teste.
- **`origin_mismatch`**: a origem autorizada no Google Cloud não é exatamente `http://localhost:8080`.
- **A janela do Google não abre**: libere pop-ups para `localhost` ou tente novamente pelo botão **Conectar**.
- **Porta 8080 ocupada**: feche o outro programa ou altere a porta no `servidor.ps1` e cadastre a nova origem no Google Cloud.
- **Dados não sincronizam**: confira o status no rodapé da barra lateral e use **Configurações → Sincronizar agora**.

## Onde ficam os dados

- **No navegador:** `localStorage`, chave `financas.v1`.
- **No Google Drive:** arquivo `financas-pessoais.json` na raiz do Drive.
- **Backups automáticos:** o app cria arquivos `financas-pessoais-conflito-AAAA...json` quando detecta edições dos dois lados e arquivos `financas-pessoais-antes-de-...-AAAA....json` antes de apagar, importar ou carregar dados de exemplo com o Drive conectado. Nada é descartado silenciosamente.
- **Exportação manual:** JSON completo ou CSV em **Configurações → Backup e dados**.

### Estratégia de sincronização

- Toda alteração é salva imediatamente no navegador.
- Se o Drive estiver conectado e a sincronização automática estiver ativa, o envio acontece ~2,5 s depois da alteração.
- Antes de sobrescrever, o app compara os horários dos dois arquivos.
- Se só um lado mudou, ele adota o lado mais novo.
- Se os dois mudaram, o lado local prevalece e o arquivo do Drive é preservado como uma cópia de conflito.
- Antes de apagar, importar ou carregar dados de exemplo com o Drive conectado, o estado atual é salvo em uma cópia de segurança no Drive.

## Estrutura do projeto

```
index.html          Estrutura, ícones SVG e carregamento dos scripts
css/styles.css      Tema claro/escuro, layout e componentes
js/store.js         Dados, localStorage, cálculos, CSV e dados de exemplo
js/charts.js        Gráficos SVG (rosca e barras) sem bibliotecas
js/drive.js         OAuth do Google + Google Drive API v3
js/app.js           Interface, formulários, navegação e eventos
servidor.ps1        Servidor local em PowerShell
iniciar.bat         Atalho para abrir o app
README.md           Este arquivo
```

Não há dependências de build. A única requisição externa é o script de login do Google (`accounts.google.com/gsi/client`), usado apenas quando você conecta o Drive.

## Formato dos dados

O backup JSON é versionado e independente de plataforma:

```json
{
  "app": "financas-pessoais",
  "version": 1,
  "updatedAt": "2026-11-27T12:00:00.000Z",
  "deviceId": "dev_...",
  "settings": { "theme": "light", "monthlyBudget": 4300 },
  "categories": [
    { "id": "cat_moradia", "name": "Moradia", "type": "despesa", "icon": "🏠", "color": "#6366f1" }
  ],
  "transactions": [
    {
      "id": "tx_...",
      "type": "despesa",
      "amount": 1500,
      "categoryId": "cat_moradia",
      "description": "Aluguel",
      "date": "2026-11-10",
      "notes": "",
      "createdAt": "2026-11-10T12:00:00.000Z",
      "updatedAt": "2026-11-10T12:00:00.000Z"
    }
  ],
  "budgets": { "cat_moradia": 1600 }
}
```

Valores monetários são números em reais. Datas de lançamento usam `AAAA-MM-DD`. O campo `updatedAt` é usado na detecção de conflitos.

## Versão Desktop (Windows)

O projeto inclui uma versão desktop para Windows usando **Tauri v2**, que empacota o app web como um programa nativo.

### Compilar

Pré-requisitos:
- Rust (rustup): https://rustup.rs/
- Tauri CLI: `cargo install tauri-cli`

```bash
# Na raiz do projeto:
cargo tauri build
```

Os instaladores serão gerados em:
- `src-tauri/target/release/bundle/nsis/` → `.exe` (instalador)
- `src-tauri/target/release/bundle/msi/` → `.msi`

### Desenvolvimento

```bash
cargo tauri dev
```

### Notas
- A versão desktop usa o mesmo código web (HTML/CSS/JS)
- A pasta `frontend/` é gerada automaticamente a partir dos arquivos do app web
- O Google Drive OAuth funciona via loopback (http://127.0.0.1) no desktop
- Os dados são salvos localmente via localStorage (mesmo que no navegador)

A separação foi pensada para facilitar a portabilidade:

- **Interface:** `index.html`, `css/` e `js/app.js` podem rodar dentro de WebView2 (WinUI/WPF), Electron ou Tauri sem grandes mudanças.
- **Dados:** `js/store.js` concentra o modelo e as regras. Na versão desktop, troque o `localStorage` por um arquivo em `%APPDATA%\FinancasPessoais\financas.json`, mantendo o mesmo JSON e a mesma versão de esquema.
- **Google Drive:** `js/drive.js` usa REST puro. Em um app desktop, o fluxo OAuth recomendado é **loopback + PKCE** (abrir o navegador, receber o código em `http://127.0.0.1:porta` e trocar por token). O escopo pode continuar sendo `drive.file`. Não é preciso usar o Google Identity Services dentro da janela.
- **Segurança:** nunca coloque um *client secret* no código do app desktop. Use PKCE e armazene os tokens no Gerenciador de Credenciais do Windows.
- **Migração:** importe o JSON exportado pelo app web para começar a versão desktop com os mesmos dados.

## Privacidade

- Nenhum dado é enviado para servidores do desenvolvedor.
- O único destino externo é a API do Google Drive, quando você conecta sua conta.
- Não há anúncios, analytics ou rastreamento.
- O arquivo do Drive pode ser apagado a qualquer momento pela interface do Google Drive.

## Desenvolvimento

Não há etapa de build. Edite os arquivos e recarregue o navegador. Para validar a sintaxe dos scripts:

```bat
node --check js/store.js
node --check js/charts.js
node --check js/drive.js
node --check js/app.js
```

Para testar a sincronização é necessário um Client ID real e uma conta Google autorizada; não há mock da API do Drive no projeto.
